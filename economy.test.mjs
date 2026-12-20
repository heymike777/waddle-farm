import test from 'node:test'
import assert from 'node:assert/strict'
import { localFarm } from './src/local-farm.js'
import { onShift, activeCrew, timeLeft, gardenHire, costs, land } from './src/economy.js'
import { pads } from './src/estate.js'
import { plotAt } from './src/rules.js'
import { buildSites } from './src/work-sites.js'
import { feeder } from './src/coop.js'
import { jobPoint } from './src/chapter.js'

function setup(zone, modify = () => {}) {
  let value = null
  const store = {
    getItem: () => value,
    setItem: (_, v) => {
      value = v
    },
  }
  localFarm(store)
  const p = JSON.parse(value)
  p.active = zone
  p.frontier = 9
  const f = p.fields[zone]
  f.coins = 5000
  modify(p, f)
  value = JSON.stringify(p)
  const load = () => localFarm(store)
  let s = load().state
  function act(op, a) {
    s = load().update(s.rev, op, a)
    return s
  }
  const buy = (arg, t) => act(10, { op: 8, arg, ...buildSites[zone][arg], at: t * 1000 })
  return { load, act, buy }
}
test('Carrot Valley requires exactly 500 coins for a ten-minute shift', () => {
  const hire = [{ type: 'pad', plot: 3, ...pads[1], at: 1000000 }]
  const poor = setup(0, (_, f) => (f.coins = 499))
  assert.throws(() => poor.act(1, hire))
  assert.equal(poor.load().state.coins, 499)
  const paid = setup(0, (_, f) => (f.coins = 500)).act(1, hire)
  assert.equal(paid.coins, 0)
  assert.equal(paid.until[0], 1600)
})

for (const zone of [0, 1])
  test('garden ' + zone + ' ends on the deadline and retains cargo until a paid rehire', () => {
    const { act, load } = setup(zone)
    const hire = (t) => act(1, [{ type: 'pad', plot: 3, ...pads[1], at: t * 1000 }])
    const work = (plot, t) => act(1, [{ type: 'hand', zone, plot, ...plotAt(plot), at: t * 1000 }])
    let s = hire(1000)
    assert.equal(timeLeft(s, 0, 1000), '10:00')
    assert.throws(() => hire(1599))
    s = work(0, 1599)
    assert.equal(timeLeft(s, 0, 1599), '0:01')
    assert.equal(onShift(s, 0, 1600), false)
    assert.throws(() => work(1, 1600))
    assert.equal(load().state.coins, 5000 - gardenHire[zone])
    s = hire(2000)
    assert.equal(s.coins, 5000 - 2 * gardenHire[zone])
    assert.equal(s.hand.cargo, 1)
    assert.equal(s.until[0], 2600)
  })
for (const zone of [3])
  test('pen ' + zone + ' keeps separate contracts for feed and sales', () => {
    const { act, buy } = setup(zone)
    buy(zone, 1000)
    buy(zone + 1, 1010)
    const visit = (op, q, t) => act(11, { zone, op, arg: 0, ...q, at: t * 1000 })
    const s = visit(14, plotAt(0), 1599)
    assert.equal(onShift(s, zone, 1600), false)
    assert.equal(onShift(s, zone + 1, 1600), true)
    assert.throws(() => visit(15, feeder, 1600))
    assert.throws(() => buy(zone + 1, 1601))
    const renewed = buy(zone, 1602)
    assert.equal(renewed.until[zone + 1], 1610)
    assert.equal(renewed.coins, 5000 - 2 * costs[zone][zone][0] - costs[zone][zone + 1][0])
    assert.ok(s.jobs[1] > 0)
    assert.equal(renewed.jobs[1], s.jobs[1])
    assert.equal(visit(15, feeder, 1605).jobs[1], 0)
  })
test('Wheat Fields has no catch-up after expiry', (t) => {
  let at = 1000000
  t.mock.method(Date, 'now', () => at)
  const { act, buy } = setup(8)
  buy(0, 1000)
  const pick = () => act(16, { zone: 8, op: 10, ...plotAt(0), at })
  at += 3000
  const s = pick()
  assert.ok(s.depot.loads[0] > 0)
  assert.equal(s.stock[0], 0)
  at = 1600000
  assert.throws(pick)
  assert.deepEqual(act(7, 7).fields[8].depot, s.depot)
  assert.equal(act(7, 8).coins, 5000 - costs[8][0][0])
  assert.equal(buy(0, 50000).coins, 5000 - 2 * costs[8][0][0])
})
test('legacy land credit migrates once and previous hires get a single free shift', () => {
  const { act, load } = setup(0, (p, f) => {
    delete p.economy
    p.frontier = 0
    p.paid = 800
    f.worker = true
  })
  assert.equal(load().state.frontier, 1)
  assert.equal(load().state.coins, 5320)
  const start = Math.floor(Date.now() / 1000)
  const end = act(7, 1).fields[0].until[0]
  assert.ok(end >= start + 600 && end <= Math.floor(Date.now() / 1000) + 600)
  const s = act(7, 0)
  assert.equal(s.until[0], end)
  assert.equal(s.coins, 5320)
  const old = setup(7, (p) => {
    delete p.economy
    p.frontier = 7
    p.paid = 123
  }).load().state
  assert.equal(land[8] - old.paid, 3877)
})
test('festival pays one bonus when the least served stall catches up', () => {
  const { act } = setup(9, (_, s) => s.stock.fill(10))
  let t = 1000
  const sale = (k) => {
    const { x, z } = jobPoint(9, null, { op: 7, arg: k })
    return act(10, { op: 7, arg: k, x, z, at: (t += 5) * 1000 }).coins
  }
  assert.equal(sale(0), 5048)
  assert.equal(sale(0), 5096)
  assert.equal(sale(1), 5160)
  assert.equal(sale(3), 5208)
  assert.equal(sale(2), 5808)
  assert.equal(sale(2), 6108)
})
