import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('a slow kept read cannot overwrite a newer refresh result', async () => {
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
      const call = quotaCalls
      // First (kept) call is slow, second (refresh) call is fast, so the older
      // request finishes last and must NOT win the cache.
      const delay = call === 1 ? 150 : 10
      setTimeout(() => {
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ object: 'list', data: [
          { provider: 'alpha', name: 'Alpha', kind: 'subscription', windows: [{ name: 'Weekly', remaining: call === 1 ? 40 : 90 }] },
        ] }))
      }, delay)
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

  const slowKept = get('/magpie-balance/api/summary?kept=1')
  await new Promise((r) => setTimeout(r, 10))
  const fastRefresh = get('/magpie-balance/api/summary?refresh=1')
  const [keptRes, refreshRes] = await Promise.all([slowKept, fastRefresh])
  assert.equal(keptRes.status, 200)
  assert.equal(refreshRes.status, 200)
  assert.equal(refreshRes.body.kept, false)
  assert.equal(quotaCalls, 2)

  // The refresh committed, so the next kept read must go upstream again rather
  // than being served from a cache the slow kept may have written.
  await get('/magpie-balance/api/summary?kept=1')
  assert.equal(quotaCalls, 3, 'newest refresh must own the cache; no stale overwrite')

  await new Promise((r) => server.close(r))
  await new Promise((r) => magpie.close(r))
})
