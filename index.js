/**
 * Host half of the Magpie balance bundle.
 *
 * The browser asks the package's own same-origin route for a normalised
 * Magpie quota snapshot. The gateway URL is discovered locally and is never
 * exposed as a credential; the plugin sends no telemetry anywhere.
 */
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

const ROUTE = '/magpie-balance/api/summary'
const DEFAULT_GATEWAY = 'http://127.0.0.1:3425'
const KEEP_CACHE_MS = 15_000
const STALE_MAX_MS = 10 * 60_000
const REQUEST_TIMEOUT_MS = 15_000
const PROBE_TIMEOUT_MS = 1_500

export const inject = ['webServer', 'connection']

let resolvedGateway
let cachedKept
let lastGood
let inFlight
let inFlightRefresh = false

class MagpieError extends Error {
  constructor(code, message, details = {}) {
    super(message)
    this.name = 'MagpieError'
    this.code = code
    Object.assign(this, details)
  }
}

function normalizeGateway(raw) {
  if (typeof raw !== 'string' || raw.trim() === '') return undefined
  let value = raw.trim().replace(/\/+$/, '')
  value = value.replace(/\/v1$/i, '')
  if (!/^https?:\/\//i.test(value)) value = `http://${value}`
  try {
    const url = new URL(value)
    return url.origin + (url.pathname === '/' ? '' : url.pathname.replace(/\/+$/, ''))
  } catch {
    return undefined
  }
}

function pushGateway(list, value) {
  const normalized = normalizeGateway(value)
  if (normalized !== undefined && !list.includes(normalized)) list.push(normalized)
}

function magpieConfigDir() {
  if (typeof process.env.MAGPIE_CONFIG_DIR === 'string' && process.env.MAGPIE_CONFIG_DIR.trim() !== '') {
    return process.env.MAGPIE_CONFIG_DIR.trim()
  }
  return join(homedir(), '.config', 'magpie')
}

async function readJsonFile(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    return undefined
  }
}

function localDay(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

function truthySetting(value) {
  return value === true || value === 'on' || value === 'true' || value === 1
}

/**
 * Read every provider configured in Magpie, including providers whose vendor
 * has no quota endpoint. The quota API omits those providers entirely; the
 * balance panel still lists them so a newly added channel is not invisible.
 */
async function readConfiguredProviders() {
  const config = await readJsonFile(join(magpieConfigDir(), 'providers.json'))
  const rows = Array.isArray(config?.providers) ? config.providers : []
  const result = []

  for (const provider of rows) {
    if (typeof provider?.id !== 'string' || provider.id.trim() === '') continue
    const name = typeof provider.name === 'string' && provider.name.trim() !== ''
      ? provider.name.trim()
      : provider.id
    result.push({ provider: provider.id, name })
  }
  return result
}

/**
 * Read Magpie's per-channel daily check-in switches and today's outcome.
 *
 * `pluginCheckins` is the switch map written by the Magpie usage card; the
 * legacy *Checkin keys cover Magpie builds that predate that map.
 */
async function readCheckinInfo() {
  const dir = magpieConfigDir()
  const [providers, settings, records] = await Promise.all([
    readJsonFile(join(dir, 'plugin-providers.json')),
    readJsonFile(join(dir, 'settings.json')),
    readJsonFile(join(dir, 'plugin-checkin.json')),
  ])

  const providerRows = Array.isArray(providers) ? providers : []
  const autoSwitches = settings?.pluginCheckins && typeof settings.pluginCheckins === 'object'
    ? settings.pluginCheckins
    : {}
  const legacyKeys = {
    workbuddy: 'workbuddyCheckin',
    'trae-cn': 'traeCheckin',
    minimax: 'minimaxCheckin',
    qoder: 'qoderCheckin',
  }
  const today = localDay()
  const result = {}

  for (const provider of providerRows) {
    if (typeof provider?.id !== 'string' || provider.checkin !== true) continue
    const id = provider.id
    const legacy = legacyKeys[id]
    const record = Object.entries(records ?? {})
      .filter(([key, value]) => key.startsWith(`${id}|`) && value?.day === today)
      .sort(([, a], [, b]) => String(b?.at ?? '').localeCompare(String(a?.at ?? '')))[0]?.[1]

    result[id] = {
      supported: true,
      auto: truthySetting(autoSwitches[id]) || (legacy !== undefined && truthySetting(settings?.[legacy])),
      today: record === undefined
        ? null
        : {
          outcome: typeof record.outcome === 'string' ? record.outcome : undefined,
          credit: typeof record.credit === 'number' ? record.credit : undefined,
          day: record.day,
          at: record.at,
        },
    }
  }
  return result
}

async function gatewayCandidates() {
  const candidates = []
  pushGateway(candidates, process.env.MAGPIE_URL)
  pushGateway(candidates, process.env.MAGPIE_GATEWAY_URL)

  const configPaths = [join(homedir(), '.config', 'magpie', 'gateway.json')]
  if (process.env.APPDATA) configPaths.push(join(process.env.APPDATA, 'magpie', 'gateway.json'))
  for (const path of configPaths) {
    try {
      const config = JSON.parse(await readFile(path, 'utf8'))
      pushGateway(candidates, config.url)
      pushGateway(candidates, config.host)
      const port = typeof config.addr === 'string' ? config.addr.match(/:(\d+)\s*$/)?.[1] : undefined
      if (port !== undefined) pushGateway(candidates, `http://127.0.0.1:${port}`)
    } catch {
      // A missing or unreadable gateway record is normal on a fresh install.
    }
  }

  pushGateway(candidates, DEFAULT_GATEWAY)
  return candidates
}

async function probeGateway(base) {
  try {
    const response = await fetch(`${base}/api/hello`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    })
    if (!response.ok) return false
    const body = await response.json()
    return body?.name === 'magpie'
  } catch {
    return false
  }
}

async function resolveGateway(config) {
  const configured = normalizeGateway(config?.gatewayUrl)
  if (configured !== undefined) return configured
  if (resolvedGateway !== undefined) return resolvedGateway

  const candidates = await gatewayCandidates()
  for (const candidate of candidates) {
    if (await probeGateway(candidate)) {
      resolvedGateway = candidate
      return candidate
    }
  }
  throw new MagpieError(
    'magpie_unreachable',
    'Magpie is not reachable. Make sure Magpie is running.',
    { detail: `Tried ${candidates.join(', ')}` },
  )
}

async function fetchQuotas(gateway, refresh) {
  const url = `${gateway}/v1/magpie/quotas${refresh ? '' : '?kept=1'}`
  const headers = { accept: 'application/json' }
  if (process.env.MAGPIE_API_KEY) headers.authorization = `Bearer ${process.env.MAGPIE_API_KEY}`

  let response
  try {
    response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (error) {
    const code = error?.name === 'TimeoutError' || error?.name === 'AbortError'
      ? 'magpie_timeout'
      : 'magpie_unreachable'
    throw new MagpieError(
      code,
      code === 'magpie_timeout' ? 'Magpie took too long to answer.' : 'Magpie is not reachable.',
      { detail: error instanceof Error ? error.message : String(error) },
    )
  }

  let body
  const text = await response.text()
  try {
    body = JSON.parse(text)
  } catch {
    throw new MagpieError('magpie_invalid_response', 'Magpie returned invalid JSON.', {
      status: response.status,
      detail: text.slice(0, 300),
    })
  }
  if (!response.ok) {
    throw new MagpieError('magpie_http', `Magpie returned HTTP ${response.status}.`, {
      status: response.status,
      detail: body?.error?.message ?? body?.error ?? undefined,
    })
  }
  if (body?.object !== 'list' || !Array.isArray(body.data)) {
    throw new MagpieError('magpie_invalid_response', 'Magpie returned an unexpected quota payload.', {
      status: response.status,
    })
  }
  return body
}

async function readSummary(refresh, config) {
  if (!refresh && cachedKept !== undefined && Date.now() - cachedKept.cachedAt < KEEP_CACHE_MS) {
    return cachedKept.payload
  }
  if (inFlight !== undefined && (!refresh || inFlightRefresh)) return inFlight

  const task = (async () => {
    const gateway = await resolveGateway(config)
    try {
      const body = await fetchQuotas(gateway, refresh)
      let checkins = {}
      try {
        checkins = await readCheckinInfo()
      } catch {
        // Check-in metadata is optional; the quota reading must still render.
      }
      let configuredProviders = []
      try {
        configuredProviders = await readConfiguredProviders()
      } catch {
        // Provider discovery is optional; quota entries must still render.
      }
      const entries = body.data.map((entry) => ({
        ...entry,
        checkin: checkins[entry?.provider] ?? { supported: false, auto: false, today: null },
      }))
      const listed = new Set(entries.map((entry) => entry?.provider))
      for (const provider of configuredProviders) {
        if (listed.has(provider.provider)) continue
        entries.push({
          provider: provider.provider,
          name: provider.name,
          kind: 'provider',
          windows: [],
          noQuota: true,
          checkin: checkins[provider.provider] ?? { supported: false, auto: false, today: null },
        })
      }
      const payload = {
        ok: true,
        fetchedAt: new Date().toISOString(),
        kept: !refresh,
        gateway,
        data: entries,
      }
      lastGood = { payload, at: Date.now() }
      if (!refresh) cachedKept = { payload, cachedAt: Date.now() }
      else cachedKept = undefined
      return payload
    } catch (error) {
      if (lastGood !== undefined && Date.now() - lastGood.at < STALE_MAX_MS) {
        return {
          ...lastGood.payload,
          ok: true,
          stale: true,
          warning: error instanceof Error ? error.message : String(error),
        }
      }
      throw error
    }
  })().finally(() => {
    inFlight = undefined
    inFlightRefresh = false
  })

  inFlight = task
  inFlightRefresh = refresh
  return task
}

function sendJson(res, status, body) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(text),
  })
  res.end(text)
}

function statusFor(error) {
  if (error?.code === 'magpie_timeout') return 504
  if (error?.code === 'magpie_unreachable' || error?.code === 'magpie_http') return 502
  if (error?.code === 'magpie_invalid_response') return 502
  return 500
}

export function apply(ctx, config = {}) {
  const route = {
    kind: 'exact',
    path: ROUTE,
    handler: async (req, res) => {
      const rejection = ctx.connection.requestRejection(req)
      if (rejection !== undefined) {
        res.writeHead(rejection)
        res.end(rejection === 401 ? 'unauthorized' : 'forbidden')
        return
      }
      if (req.method !== 'GET') {
        res.writeHead(405, { allow: 'GET', 'content-type': 'text/plain; charset=utf-8' })
        res.end('Method not allowed')
        return
      }

      let refresh = false
      try {
        const url = new URL(req.url ?? ROUTE, 'http://localhost')
        refresh = url.searchParams.get('refresh') === '1'
      } catch {
        // A malformed URL is treated as a normal kept read.
      }

      try {
        sendJson(res, 200, await readSummary(refresh, config))
      } catch (error) {
        const known = error instanceof MagpieError
        sendJson(res, statusFor(error), {
          ok: false,
          code: known ? error.code : 'internal',
          error: error instanceof Error ? error.message : String(error),
          status: known ? error.status : undefined,
          detail: known ? error.detail : undefined,
        })
      }
    },
  }

  ctx.effect(() => ctx.webServer.register(route), 'magpie-balance: quota summary route')
}
