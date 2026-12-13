/**
 * Reading quota payloads from Magpie's /v1/magpie/quotas endpoint.
 */
import { REQUEST_TIMEOUT_MS } from './constants.js'
import { MagpieError } from './errors.js'
import { isAllowedGateway } from './util.js'

/** Convert a fetch/body transport failure into a MagpieError. */
function asTransportError(error) {
  const code = error?.name === 'TimeoutError' || error?.name === 'AbortError'
    ? 'magpie_timeout'
    : 'magpie_unreachable'
  return new MagpieError(
    code,
    code === 'magpie_timeout' ? 'Magpie took too long to answer.' : 'Magpie is not reachable.',
    { detail: error instanceof Error ? error.message : String(error) },
  )
}

/**
 * Fetch the raw quota list. refresh=true asks Magpie to re-read every provider;
 * otherwise Magpie serves its kept snapshot.
 * @param {string} gateway
 * @param {boolean} refresh
 * @returns {Promise<any>}
 */
export async function fetchQuotas(gateway, refresh) {
  // Defence in depth: never send MAGPIE_API_KEY to an unapproved address, even
  // if a future caller forgets to gate the gateway first.
  if (!isAllowedGateway(gateway)) {
    throw new MagpieError(
      'magpie_config',
      'Refusing to send Magpie credentials to a non-loopback gateway.',
      { detail: gateway },
    )
  }

  const url = `${gateway}/v1/magpie/quotas${refresh ? '' : '?kept=1'}`
  const headers = { accept: 'application/json' }
  if (process.env.MAGPIE_API_KEY) headers.authorization = `Bearer ${process.env.MAGPIE_API_KEY}`

  let response
  try {
    response = await fetch(url, {
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  } catch (error) {
    throw asTransportError(error)
  }

  let text
  try {
    text = await response.text()
  } catch (error) {
    throw asTransportError(error)
  }

  let body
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
