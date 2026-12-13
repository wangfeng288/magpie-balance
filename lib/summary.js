/**
 * Assembling the browser-facing summary: quota entries merged with check-in
 * metadata and Magpie's configured-but-unlisted providers, with a kept cache and
 * a short stale window so a brief Magpie outage does not blank the sidebar.
 */
import { KEEP_CACHE_MS, STALE_MAX_MS } from './constants.js'
import { readConfiguredProviders, readCheckinInfo } from './config.js'
import { resetGatewayCache, resolveGateway } from './gateway.js'
import { fetchQuotas } from './quotas.js'

let cachedKept
let lastGood
let inFlight
let inFlightRefresh = false

/**
 * Build the summary payload, reusing the kept cache when possible and serving
 * the last good snapshot briefly when Magpie fails.
 * @param {boolean} refresh
 * @param {{ gatewayUrl?: string }} [config]
 * @returns {Promise<any>}
 */
export async function readSummary(refresh, config) {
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
