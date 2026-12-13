/**
 * Reading Magpie's on-disk configuration: the list of configured providers and
 * the per-channel daily check-in switches and outcomes.
 */
import { homedir } from 'node:os'
import { join } from 'node:path'
import { localDay, readJsonFile, truthySetting } from './util.js'

/**
 * Directory holding Magpie's configuration. Honours MAGPIE_CONFIG_DIR, otherwise
 * falls back to ~/.config/magpie.
 * @returns {string}
 */
export function magpieConfigDir() {
  if (typeof process.env.MAGPIE_CONFIG_DIR === 'string' && process.env.MAGPIE_CONFIG_DIR.trim() !== '') {
    return process.env.MAGPIE_CONFIG_DIR.trim()
  }
  return join(homedir(), '.config', 'magpie')
}

/**
 * Read every provider configured in Magpie, including providers whose vendor
 * has no quota endpoint. The quota API omits those providers entirely; the
 * balance panel still lists them so a newly added channel is not invisible.
 * @returns {Promise<Array<{ provider: string, name: string }>>}
 */
export async function readConfiguredProviders() {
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

/** Legacy per-provider check-in settings for Magpie builds that predate pluginCheckins. */
const LEGACY_CHECKIN_KEYS = {
  workbuddy: 'workbuddyCheckin',
  'trae-cn': 'traeCheckin',
  minimax: 'minimaxCheckin',
  qoder: 'qoderCheckin',
}

/**
 * Read Magpie's per-channel daily check-in switches and today's outcome.
 *
 * pluginCheckins is the switch map written by the Magpie usage card; the legacy
 * *Checkin keys cover Magpie builds that predate that map.
 * @returns {Promise<Record<string, { supported: boolean, auto: boolean, today: object | null }>>}
 */
export async function readCheckinInfo() {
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
  const today = localDay()
  const result = {}

  for (const provider of providerRows) {
    if (typeof provider?.id !== 'string' || provider.checkin !== true) continue
    const id = provider.id
    const legacy = LEGACY_CHECKIN_KEYS[id]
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
