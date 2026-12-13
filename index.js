/**
 * Host half of the Magpie balance bundle.
 *
 * The browser asks the package's own same-origin route for a normalised Magpie
 * quota snapshot. The gateway URL is discovered locally and is never exposed as
 * a credential; the plugin sends no telemetry anywhere.
 *
 * The implementation is split across ./lib so each concern (gateway discovery,
 * quota transport, config reading, summary assembly) can be reviewed on its own.
 * This file only wires the HTTP route into the DSH web server.
 */
import { ROUTE } from './lib/constants.js'
import { MagpieError, statusFor } from './lib/errors.js'
import { readSummary } from './lib/summary.js'
import { sendJson } from './lib/util.js'

// DSH 0.3.0-rc.1: the Host `connection` service no longer exposes
// `requestRejection`. Route admission is enforced by the WebServer/Connection
// layer through the route's `auth` policy, so only `webServer` is injected here.
export const inject = ['webServer']

/**
 * Register the quota summary route.
 * @param {{ webServer: any, effect: Function }} ctx
 * @param {{ gatewayUrl?: string }} [config]
 */
export function apply(ctx, config = {}) {
  const route = {
    kind: 'exact',
    path: ROUTE,
    // `required` makes the WebServer require a live (authenticated) Peer before
    // dispatch, which replaces the old in-handler
    // `ctx.connection.requestRejection(req)` origin/credential check removed in
    // DSH 0.3.0-rc.1.
    auth: 'required',
    handler: async (req, res) => {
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
