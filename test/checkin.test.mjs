import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function loadCheckinBadge() {
  const src = readFileSync(join(root, 'client.js'), 'utf8')
  const start = src.indexOf('    function checkinBadge')
  const end = src.indexOf('    function formatPercent')
  assert.ok(start >= 0 && end > start, 'checkinBadge found')
  const fn = src.slice(start, end)
  const context = { t: (key) => key }
  vm.createContext(context)
  vm.runInContext(`${fn}; this.checkinBadge = checkinBadge`, context)
  return context
}

test('checkinBadge classifies each supported state correctly', () => {
  const ctx = loadCheckinBadge()
  const state = (checkin) => ctx.checkinBadge({ checkin }, ctx.t).state

  assert.equal(state({ supported: false, auto: false, today: null }), 'none')
  assert.equal(state({ supported: true, auto: false, today: null }), 'none')
  assert.equal(state({ supported: true, auto: true, today: null }), 'pending')
  assert.equal(state({ supported: true, auto: false, today: { outcome: 'claimed', credit: 10 } }), 'claimed')
  assert.equal(state({ supported: true, auto: true, today: { outcome: 'claimed', credit: 10 } }), 'claimed')
  assert.equal(state({ supported: true, auto: true, today: { outcome: 'failed' } }), 'failed')
  assert.equal(state({ supported: true, auto: true, today: { outcome: 'ineligible' } }), 'ineligible')
})
