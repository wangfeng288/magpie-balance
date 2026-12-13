import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('discovery/transport failure serves the last good snapshot as stale', async () => {
  process.env.MAGPIE_CONFIG_DIR = await mkdtemp(join(tmpdir(), 'magpie-stale-'))
  const magpie = http.createServer((req, res) => {
    if (req.url === '/api/hello') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ name: 'magpie' }))
      return
    }
    if (req.url?.startsWith('/v1/magpie/quotas')) {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ object: 'list', data: [{ provider: 'alpha', name: 'Alpha', kind: 'subscription', windows: [{ name: 'Weekly', remaining: 40 }] }] }))
      return
    }
    res.writeHead(404); res.end()
  })
  await new Promise((r) => magpie.listen(0, '127.0.0.1', r))
  const magpieUrl = `http://127.0.0.1:${magpie.address().port}`

  const routes = []
  const ctx = {
    logger: console,
    effect(fn) { const d = fn(); return () => d?.() },
    webServer: { register(route) { routes.push(route); return () => {} } },
    connection: { requestRejection() { return undefined } },
  }
  const mod = await import(pathToFileURL(join(root, 'index.js')).href)
  mod.apply(ctx, { gatewayUrl: magpieUrl })
  const server = http.createServer((req, res) => routes[0].handler(req, res))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const get = (path) => fetch(`http://127.0.0.1:${server.address().port}${path}`).then(async (r) => ({ status: r.status, body: await r.json() }))

  const ok = await get('/magpie-balance/api/summary?refresh=1')
  assert.equal(ok.status, 200)
  assert.equal(ok.body.stale, undefined)

  await new Promise((r) => magpie.close(r))
  const staleRes = await get('/magpie-balance/api/summary?refresh=1')
  assert.equal(staleRes.status, 200)
  assert.equal(staleRes.body.stale, true)
  assert.equal(staleRes.body.ok, true)
  assert.ok(typeof staleRes.body.warning === 'string' && staleRes.body.warning.length > 0)

  await new Promise((r) => server.close(r))
})
