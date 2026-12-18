import test from 'node:test'
import assert from 'node:assert/strict'
import { cargoLayout } from './src/cargo.js'
import { capacity, upgradePad, backpackContents, bagOrder } from './src/backpack.js'
import { bag } from './src/economy.js'
import { localFarm } from './src/local-farm.js'
import { encodeActions } from './src/chain.js'
import { pads } from './src/estate.js'
import { plotAt, sale } from './src/rules.js'
import { basket, feeder } from './src/coop.js'
import { station } from './src/work-sites.js'

function setup(zone, change = () => {}) {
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
  p.fields[0].inventory = 0
  p.fields[0].ready.fill(0)
  change(p.fields)
  value = JSON.stringify(p)
  const load = () => localFarm(store)
  let s = load().state
  const act = (op, a) => (s = load().update(s.rev, op, a))
  let t = 1e6
  const visit = (op, q, arg = 0) => act(10, { op, arg, ...q, at: (t += 10000) })
  const pick = (j) => act(1, [{ type: 'pick', plot: j, ...plotAt(j), at: (t += 500) }])
  return { act, load, visit, pick }
}
test('10 carrots + 10 potatoes + 10 eggs, only the matching line takes goods', () => {
  const { act, pick, visit, load } = setup(0, (fields) => {
    fields[2].stalls[1] = 27
    fields[2].upgrades[4] = 2
  })
  for (const i of [0, 1]) {
    if (i) act(7, 1)
    for (let j = 0; j < 10; j++) pick(j)
    assert.throws(() => pick(10), /Bag full/)
  }
  act(7, 2)
  const s = visit(13, basket)
  assert.deepEqual([s.fields[0].inventory, s.fields[1].inventory, s.stock[2], s.stalls[1]], [10, 10, 10, 17])
  assert.throws(() => visit(13, basket))
  act(7, 1)
  const sold = act(1, [{ type: 'give', ...sale, at: 2e6 }])
  assert.deepEqual([sold.fields[0].inventory, sold.inventory, sold.fields[2].stock[2]], [10, 9, 10])
  assert.deepEqual(load().state, sold)
})
test('the workshop is the only place to buy capacity', () => {
  for (const zone of [0, 1]) {
    const { act } = setup(zone, (fields) => {
      fields[zone].coins = 100
    })
    const pad = { type: 'pad', plot: 0, ...pads[0], at: 1e6 }
    assert.throws(() => act(1, [{ ...pad, x: -2.1, z: 1.8 }]))
    if (zone) assert.throws(() => act(1, [pad]))
  }
})
test('one paid pad level raises every limit and never encodes a hire', () => {
  const { act } = setup(0, (fields) => {
    fields[0].coins = 5100
  })
  let coins = 5100
  for (const [tier, cost] of bag.entries()) {
    assert.equal(cost, 20 * 2 ** tier)
    const pad = { type: 'pad', plot: upgradePad(tier), ...pads[0], at: 1e6 + tier * 5000 }
    assert.equal(encodeActions([pad])[0], tier < 3 ? 21 + tier : 64 + tier)
    assert.throws(() => act(1, [{ ...pad, x: 4 }]))
    const s = act(1, [pad])
    assert.equal(s.coins, (coins -= cost))
    assert.equal(s.worker, false)
    assert.ok(s.fields.every((f) => capacity(f) === 15 + tier * 5))
    assert.throws(() => act(1, [pad]))
  }
  assert.equal(coins, 0)
  assert.throws(() => act(1, [{ type: 'pad', plot: upgradePad(bag.length), ...pads[0], at: 2e6 }]))
})
test('wheat follows the bag across zones, grass has its own slots, helpers keep their own baskets', () => {
  const { act, visit } = setup(4, (f) => {
    f[4].stock[0] = 10
    f[3].stock[0] = 10
    f[2].upgrades[2] = 1
    f[2].handTimes = [0, 0]
    f[2].until = [0, 0, 2000]
  })
  const s = act(7, 2)
  assert.equal(s.stock[0], 10)
  assert.equal(s.fields[4].stock[0], 0)
  assert.equal(s.fields[3].stock[0], 10)
  assert.throws(() => visit(0, plotAt(0)))
  const hand = act(11, { zone: 2, op: 14, arg: 0, ...plotAt(0), at: 1010000 })
  assert.ok(hand.jobs[1] > 0)
  assert.equal(hand.stock[0], 10)
  assert.equal(visit(1, feeder).stalls[0], 10)
  assert.equal(act(7, 6).stock[0], 0)
})
test('a station leaves the uncollected part of a batch, including after reload', () => {
  const { visit, load } = setup(5, (f) => {
    f[5].stock[5] = 9
    f[5].jobs[2] = 0x53
  })
  const s = visit(3, station(5, 3))
  assert.equal(s.stock[5], 10)
  assert.equal(load().state.jobs[2], 0x52)
  assert.throws(() => visit(3, station(5, 3)))
  visit(7, sale)
  const rest = visit(3, station(5, 3))
  assert.equal(rest.stock[5], 10)
  assert.equal(rest.jobs[2], 0)
})
test('pre-limit stock remains usable without allowing any extra pickup', () => {
  const { act, visit } = setup(6, (f) => {
    f[2].stock[0] = 180
    f[6].stock[0] = 100
  })
  assert.throws(() => visit(0, plotAt(0)))
  const s = act(7, 2)
  assert.equal(s.stock[0] + s.fields[6].stock[0], 280)
  assert.equal(visit(1, feeder).stock[0], 220)
})

test('all 14 products and their stack survive every Adventure crossing and reload', () => {
  const { act, load } = setup(0, (f) => {
    f[0].inventory = 8
    f[1].inventory = 7
    f[2].stock[0] = 2
    f[4].stock[0] = 3
    f[2].stock[1] = 9 // legacy feed
    f[2].stock[2] = 6
    f[3].stock[0] = 4
    f[3].stock[3] = 3
    f[4].stock[4] = 2
    f[5].stock[5] = 1
    for (let id = 6; id <= 9; id++) f[6].stock[id] = id
    f[7].stock[10] = 10
    f[7].stock[11] = 9
    f[2].jobs[2] = 6
    f[2].stalls[1] = 50
    f[5].stock[9] = 42 // unrelated slot
  })
  for (const zone of [1, 2, 3, 4, 5, 6, 7, 8, 9, 0]) {
    const state = act(7, zone)
    for (const s of [state, load().state]) {
      const counts = backpackContents(s.fields, s.active)
      assert.deepEqual(counts, [5, 8, 6, 3, 2, 1, 6, 7, 8, 9, 10, 9, 7, 4])
      assert.deepEqual(cargoLayout(counts), bagOrder)
    }
  }
})

test('apply pending garden changes once, including older one-field accounts', () => {
  const fields = [{ inventory: 3 }, { inventory: 10 }]
  assert.equal(backpackContents(fields.slice(0, 1), 0, 4)[1], 4)
  const counts = backpackContents(fields, 1, 9)
  assert.deepEqual(cargoLayout(counts), [1, 1, 1, 12, 12, 12, 12, 12, 12, 12])
  counts[1] = 10
  counts[2] = 7
  counts[3] = 3
  assert.deepEqual(cargoLayout(counts), [1, 1, 1, 1, 12, 12, 12, 2, 2, 3])
})
