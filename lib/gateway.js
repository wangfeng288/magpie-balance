/**
 * Locating the local Magpie gateway and confirming it is really Magpie before
 * any quota read. Candidates come only from explicit environment variables,
 * Magpie's own gateway.json files and the loopback default, and only loopback
 * gateways are used unless MAGPIE_ALLOW_REMOTE is set.
 */
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { DEFAULT_GATEWAY, PROBE_TIMEOUT_MS } from './constants.js'
import { MagpieError } from './errors.js'
import { isAllowedGateway, normalizeGateway, pushGateway } from './util.js'

let resolvedGateway

/**
 * Forget a cached gateway. Pass the gateway that failed so a newer resolution
 * made by another request is not cleared by mistake.
 * @param {string} [gateway]
 */
export function resetGatewayCache(gateway) {
  if (gateway === undefined || resolvedGateway === gateway) resolvedGateway = undefined
}

/** The gateway resolved in this process, if any. */
export function getResolvedGateway() {
  return resolvedGateway
}

/**
 * Ordered, de-duplicated list of possible gateway URLs.
 * @returns {Promise<string[]>}
 */
export async function gatewayCandidates() {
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

/**
 * Cheap check that a URL answers like Magpie. This deliberately sends no
 * credentials: it must not leak MAGPIE_API_KEY to an unverified endpoint.
 * @param {string} base
 * @returns {Promise<boolean>}
 */
export async function probeGateway(base) {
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

/**
 * Resolve the gateway: an explicit config.gatewayUrl wins, then a previously
 * resolved gateway, then the probe list. Only allowed (loopback, or remote when
 * explicitly opted in) gateways are used.
 * @param {{ gatewayUrl?: string }} [config]
 * @returns {Promise<string>}
 */
export async function resolveGateway(config) {
  const configured = normalizeGateway(config?.gatewayUrl)
  if (configured !== undefined) {
    if (!isAllowedGateway(configured)) {
      throw new MagpieError(
        'magpie_config',
        'Only a loopback Magpie gateway is allowed. Set MAGPIE_ALLOW_REMOTE=1 to use a remote gateway.',
        { detail: configured },
      )
    }
    return configured
  }
  if (resolvedGateway !== undefined && isAllowedGateway(resolvedGateway)) return resolvedGateway

  const candidates = (await gatewayCandidates()).filter(isAllowedGateway)
  for (const candidate of candidates) {
    if (await probeGateway(candidate)) {
      resolvedGateway = candidate
      return candidate
    }
  }
  throw new MagpieError(
    'magpie_unreachable',
    'Magpie is not reachable. Make sure Magpie is running.',
    { detail: `Tried ${candidates.join(', ') || 'no loopback candidates'}` },
  )
}
