import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('a non-loopback gateway is rejected before any request', async () => {
  const routes = []
  const ctx = {
    logger: console,
    effect(fn) { const d = fn(); return () => d?.() },
    webServer: { register(route) { routes.push(route); return () => {} } },
    connection: { requestRejection() { return undefined } },
  }
  const mod = await import(pathToFileURL(join(root, 'index.js')).href)
  mod.apply(ctx, { gatewayUrl: 'https://example.com' })
  const server = http.createServer((req, res) => routes[0].handler(req, res))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const res = await fetch(`http://127.0.0.1:${server.address().port}/magpie-balance/api/summary?refresh=1`)
  const body = await res.json()
  assert.equal(res.status, 400)
  assert.equal(body.code, 'magpie_config')
  await new Promise((r) => server.close(r))
})
