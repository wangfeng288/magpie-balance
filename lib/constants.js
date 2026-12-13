/**
 * Shared constants for the Magpie balance host plugin.
 * Keeping them in one place makes the time budgets and route path reviewable.
 */

/** Same-origin route the browser half reads its snapshot from. */
export const ROUTE = '/magpie-balance/api/summary'

/** Fallback gateway used when Magpie does not publish its own port. */
export const DEFAULT_GATEWAY = 'http://127.0.0.1:3425'

/** How long a "kept" snapshot is reused before a fresh kept read is attempted. */
export const KEEP_CACHE_MS = 15_000

/** How long the last good snapshot may be served after Magpie becomes unreachable. */
export const STALE_MAX_MS = 10 * 60_000

/** Timeout for a quota read from Magpie. */
export const REQUEST_TIMEOUT_MS = 15_000

/** Timeout for the cheap gateway discovery probe. */
export const PROBE_TIMEOUT_MS = 1_500
