import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

async function startMagpie() {
  const calls = []
  const server = http.createServer((req, res) => {
    calls.push({ url: req.url, authorization: req.headers.authorization ?? null })
    if (req.url === '/api/hello') {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ name: 'magpie' }))
      return
    }
    if (req.url?.startsWith('/v1/magpie/quotas')) {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({
        object: 'list',
        data: [
          { provider: 'alpha', name: 'Alpha', kind: 'subscription', balance: '$5.00', windows: [
            { name: 'Weekly', remaining: 40, limit: 100, resetsAt: '2026-12-08T00:00:00Z' },
            { name: 'Monthly', remaining: 240, limit: 1000, resetsAt: '2027-01-01T00:00:00Z' },
          ] },
          { provider: 'gamma', name: 'Gamma', kind: 'balance', balance: '$1.25', windows: [] },
          { provider: 'delta', name: 'Delta', kind: 'plan', windows: [
            { name: 'Monthly', remaining: 800, limit: 1000, resetsAt: '2027-01-01T00:00:00Z' },
          ] },
        ],
      }))
      return
    }
    res.writeHead(404); res.end()
  })
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  return { server, calls, url: `http://127.0.0.1:${server.address().port}` }
}

async function prepareConfig() {
  const dir = await mkdtemp(join(tmpdir(), 'magpie-balance-test-'))
  const day = (() => {
    const now = new Date()
    return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
  })()
  await writeFile(join(dir, 'providers.json'), JSON.stringify({ providers: [{ id: 'beta', name: 'Beta Provider' }] }))
  await writeFile(join(dir, 'plugin-providers.json'), JSON.stringify([
    { id: 'alpha', checkin: true },
    { id: 'delta', checkin: true },
  ]))
  await writeFile(join(dir, 'settings.json'), JSON.stringify({ pluginCheckins: { alpha: false, delta: true } }))
  await writeFile(join(dir, 'plugin-checkin.json'), JSON.stringify({
    [`delta|${day}`]: { day, outcome: 'claimed', credit: 12, at: `${day}T08:00:00Z` },
  }))
  process.env.MAGPIE_CONFIG_DIR = dir
}

async function mount(magpieUrl) {
  const routes = []
  const ctx = {
    logger: console,
    effect(fn) { const d = fn(); return () => d?.() },
    webServer: { register(route) { routes.push(route); return () => {} } },
  }
  const mod = await import(pathToFileURL(join(root, 'index.js')).href)
  mod.apply(ctx, { gatewayUrl: magpieUrl })
  assert.equal(routes.length, 1, 'one route registered')
  const server = http.createServer((req, res) => routes[0].handler(req, res))
  await new Promise((r) => server.listen(0, '127.0.0.1', r))
  const get = async (path, options) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, options)
    const text = await res.text()
    let json
    try { json = JSON.parse(text) } catch { json = text }
    return { status: res.status, json }
  }
  return { server, get, routes }
}

test('host route: kept cache, refresh, guards and merge', async () => {
  await prepareConfig()
  const magpie = await startMagpie()
  const { server, get } = await mount(magpie.url)

  const first = await get('/magpie-balance/api/summary?kept=1')
  assert.equal(first.status, 200)
  assert.equal(first.json.ok, true)
  assert.equal(first.json.kept, true)
  const byId = (id) => first.json.data.find((e) => e.provider === id)
  assert.equal(byId('alpha').checkin.auto, false)
  assert.equal(byId('delta').checkin.today.outcome, 'claimed')
  assert.equal(byId('beta').noQuota, true)
  const quotaCalls = () => magpie.calls.filter((c) => c.url?.startsWith('/v1/magpie/quotas')).length
  assert.equal(quotaCalls(), 1)

  await get('/magpie-balance/api/summary?kept=1')
  assert.equal(quotaCalls(), 1, 'second kept served from cache')

  const refreshed = await get('/magpie-balance/api/summary?refresh=1')
  assert.equal(refreshed.status, 200)
  assert.equal(refreshed.json.kept, false)
  assert.equal(quotaCalls(), 2, 'refresh re-read upstream')

  const post = await get('/magpie-balance/api/summary', { method: 'POST' })
  assert.equal(post.status, 405)

  await new Promise((r) => server.close(r))
  await new Promise((r) => magpie.server.close(r))
})

test('host route: declares auth "required" so the WebServer admits only a live Peer', async () => {
  await prepareConfig()
  const magpie = await startMagpie()
  const { server, routes } = await mount(magpie.url)
  assert.equal(routes.length, 1, 'one route registered')
  assert.equal(routes[0].kind, 'exact')
  assert.equal(routes[0].path, '/magpie-balance/api/summary')
  assert.equal(routes[0].auth, 'required', 'admission is delegated to the WebServer auth policy')
  await new Promise((r) => server.close(r))
  await new Promise((r) => magpie.server.close(r))
})
