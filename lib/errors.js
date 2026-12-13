/**
 * Error type shared by the gateway, quota and summary layers, plus the HTTP
 * status mapping used by the route handler.
 */

export class MagpieError extends Error {
  /**
   * @param {string} code machine-readable error code
   * @param {string} message human-readable message
   * @param {Record<string, unknown>} [details] extra fields (status, detail, ...)
   */
  constructor(code, message, details = {}) {
    super(message)
    this.name = 'MagpieError'
    this.code = code
    Object.assign(this, details)
  }
}

/**
 * Map a Magpie error code to an HTTP status for the route response.
 * @param {{ code?: string }} error
 * @returns {number}
 */
export function statusFor(error) {
  if (error?.code === 'magpie_config') return 400
  if (error?.code === 'magpie_timeout') return 504
  if (error?.code === 'magpie_unreachable' || error?.code === 'magpie_http') return 502
  if (error?.code === 'magpie_invalid_response') return 502
  return 500
}
