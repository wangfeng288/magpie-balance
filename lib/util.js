/**
 * Small, dependency-free helpers shared by the host modules: URL normalisation,
 * defensive JSON file reads, the local-day key and JSON response writing.
 */
import { readFile } from 'node:fs/promises'

/**
 * Turn a loose gateway string (host, url, with/without /v1) into a clean origin.
 * @param {unknown} raw
 * @returns {string | undefined}
 */
export function normalizeGateway(raw) {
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

/**
 * Normalise a candidate and append it to the list if it is valid and new.
 * @param {string[]} list
 * @param {unknown} value
 */
export function pushGateway(list, value) {
  const normalized = normalizeGateway(value)
  if (normalized !== undefined && !list.includes(normalized)) list.push(normalized)
}

/**
 * Read and parse a JSON file, returning undefined for any error.
 * @param {string} path
 * @returns {Promise<any>}
 */
export async function readJsonFile(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'))
  } catch {
    return undefined
  }
}

/**
 * The local calendar day as YYYY-MM-DD in the machine's timezone.
 * @param {Date} [date]
 * @returns {string}
 */
export function localDay(date = new Date()) {
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

/**
 * Interpret a Magpie setting that may be stored as boolean / string / number.
 * @param {unknown} value
 * @returns {boolean}
 */
export function truthySetting(value) {
  return value === true || value === 'on' || value === 'true' || value === 1
}

/**
 * Write a JSON response with no-store caching.
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {unknown} body
 */
export function sendJson(res, status, body) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(text),
  })
  res.end(text)
}
/**
 * True when a gateway URL points at the local machine (loopback only).
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isLoopbackGateway(raw) {
  const normalized = normalizeGateway(raw)
  if (normalized === undefined) return false
  let hostname
  try {
    hostname = new URL(normalized).hostname
  } catch {
    return false
  }
  const host = hostname.replace(/^\[|\]$/g, '').toLowerCase()
  return host === 'localhost' || host === 'localhost.' || host === '::1' || /^127(?:\.\d{1,3}){3}$/.test(host)
}

/** Explicit opt-in for a remote Magpie gateway (off by default). */
export function allowRemoteGateway() {
  const value = process.env.MAGPIE_ALLOW_REMOTE
  return value === '1' || value === 'true' || value === 'on'
}

/**
 * A gateway may carry MAGPIE_API_KEY only when it is loopback, or when the user
 * has explicitly opted into remote gateways.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isAllowedGateway(raw) {
  return isLoopbackGateway(raw) || allowRemoteGateway()
}
