/**
 * Reading quota payloads from Magpie's /v1/magpie/quotas endpoint.
 */
import { REQUEST_TIMEOUT_MS } from './constants.js'
import { MagpieError } from './errors.js'

/**
 * Fetch the raw quota list. refresh=true asks Magpie to re-read every provider;
 * otherwise Magpie serves its kept snapshot.
 * @param {string} gateway
 * @param {boolean} refresh
 * @returns {Promise<any>}
 */
export async function fetchQuotas(gateway, refresh) {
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
