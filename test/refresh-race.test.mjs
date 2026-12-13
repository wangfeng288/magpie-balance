import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('refresh during a kept read still re-reads upstream', async () => {
  process.env.MAGPIE_CONFIG_DIR = await mkdtemp(join(tmpdir(), 'magpie-refresh-race-'))
  let quotaCalls = 0
  const magpie = http.createServer((req, res) => {
    if (req.url === '/api/hello') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ name: 'magpie' }))
      return
    }
    if (req.url?.startsWith('/v1/magpie/quotas')) {
      quotaCalls += 1
      setTimeout(() => {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ object: 'list', data: [{ provider: 'alpha', name: 'Alpha', kind: 'subscription', windows: [{ name: 'Weekly', remaining: 40 }] }] }))
      }, 80)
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
  const base = `http://127.0.0.1:${server.address().port}`
  const get = (path) => fetch(base + path).then(async (r) => ({ status: r.status, body: await r.json() }))

  const first = get('/magpie-balance/api/summary?kept=1')
  await new Promise((r) => setTimeout(r, 10))
  const second = get('/magpie-balance/api/summary?refresh=1')
  const [a, b] = await Promise.all([first, second])
  assert.equal(a.status, 200)
  assert.equal(b.status, 200)
  assert.equal(b.body.kept, false, 'concurrent refresh is a real refresh')
  assert.equal(quotaCalls, 2, 'both kept and refresh reached upstream')

  await new Promise((r) => server.close(r))
  await new Promise((r) => magpie.close(r))
})
