import test from 'node:test'
import assert from 'node:assert/strict'
import { chapterSize, decodeFarm } from './src/chain.js'
import { backpackContents } from './src/backpack.js'
import { localFarm, demoKey } from './src/local-farm.js'
import {
  dock,
  truckDay,
  shipment,
  truckGoods,
  truckLoads,
  truckRates,
  truckBonus,
  TruckDeliveryError,
  cargoDue,
  unload,
  rankFarms,
} from './src/truck.js'

const monday = truckDay(Date.UTC(2026, 11, 14))
const when = (day) => day * 86400000 + 60000
const visit = (day) => ({ ...dock, day, at: when(day) })
function demo() {
  const data = new Map()
  const db = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }
  const farm = localFarm(db, { demo: true })
  return { farm, db, profile: JSON.parse(data.get(demoKey)) }
}

test('demo starts unranked, partial delivery survives reload without changing coins or XP', () => {
  const { farm, db } = demo()
  const at = Date.now(),
    action = { ...dock, day: truckDay(at), at }
  const state = farm.update(0, 15, action)
  assert.equal(state.truck.completed, 0)
  assert.equal(state.truck.score, 4)
  assert.equal(state.inventory, 0)
  assert.equal(state.coins, farm.state.coins)
  assert.equal(state.xp, farm.state.xp)
  assert.deepEqual(localFarm(db, { demo: true }).state.truck, state.truck)
  assert.throws(() => farm.update(0, 15, action), /save changed/)
  assert.throws(() => farm.update(1, 15, action), /Nothing to load/)
})

test('a stale truck action can be retried without losing cargo or duplicating crystals', () => {
  const { farm, db } = demo()
  const before = db.getItem(demoKey)
  const at = Date.now()
  const action = { ...dock, day: truckDay(at), at }
  assert.throws(() => farm.update(0, 15, { ...action, at: at - 90_000 }), TruckDeliveryError)
  assert.equal(db.getItem(demoKey), before)
  const saved = farm.update(0, 15, action)
  assert.equal(saved.inventory, 0)
  assert.equal(saved.truck.total, 4)
  assert.throws(() => farm.update(1, 15, action), TruckDeliveryError)
  assert.equal(localFarm(db, { demo: true }).state.truck.total, 4)
})

test('all daily orders have the same maximum, keep excess, grass and worker cargo', () => {
  for (let day = monday; day < monday + truckLoads.length; day++) {
    const { profile } = demo()
    const { fields } = profile
    profile.frontier = 9
    fields[0].inventory = fields[1].inventory = 125
    fields[0].hand = { cargo: 3, at: 0 }
    fields[3].stock[0] = 6
    for (const [id, z] of [
      [0, 2],
      [2, 2],
      [3, 3],
      [4, 4],
      [5, 5],
      [6, 6],
      [10, 7],
      [11, 7],
    ])
      fields[z].stock[id] = 125
    fields[2].stock[0] = 1
    fields[9].stock[0] = 124
    const trip = shipment(undefined, day)
    const before = backpackContents(fields, 0)
    assert.deepEqual(cargoDue(trip, before), trip.limits)
    assert.ok(trip.limits.every((n) => n >= 16 && n <= 127))
    assert.equal(
      trip.limits.reduce((sum, n, i) => sum + n * truckRates[i], truckBonus),
      1180,
    )
    unload(profile, visit(day), when(day))
    const after = backpackContents(fields, 0)
    assert.deepEqual(
      truckGoods.map((id) => before[id] - after[id]),
      trip.limits,
    )
    assert.equal(fields[3].stock[0], 6)
    assert.equal(fields[0].hand.cargo, 3)
    assert.equal(profile.truck.completed, 1)
    assert.equal(shipment(profile.truck, day + 14).completed, 1)
    assert.equal(profile.truck.score, 1180)
    assert.equal(shipment(profile.truck, day).full, true)
    assert.throws(() => unload(profile, visit(day), when(day)), /Nothing to load/)
    assert.equal(profile.truck.total, 1180)
  }
})

test('a visit requires the loading pad, time to reach it, the correct day and zone', () => {
  const { profile } = demo(),
    action = visit(monday),
    now = when(monday)
  for (const change of [
    { x: 1 },
    { z: 4 },
    { at: now - 21000 },
    { at: now + 2100 },
    { day: monday + 1 },
    { day: monday - 1 },
  ]) {
    assert.throws(() => unload(profile, { ...action, ...change }, now))
  }
  profile.fields[0].position.at = now - 300
  assert.throws(() => unload(profile, action, now))
  profile.fields[0].position.at = 0
  for (let i = 1; i < 10; i++) {
    profile.active = i
    assert.throws(() => unload(profile, action, now))
  }
  profile.active = 0
  const midnight = monday * 86400000
  unload(profile, { ...action, at: midnight - 1000, day: monday - 1 }, midnight + 1000)
  assert.equal(profile.truck, undefined)
  assert.equal(profile.fields[0].inventory, 4)
})

test('split deliveries reach the requested quantity once and weeks roll over on Monday UTC', () => {
  const { profile } = demo()
  const sunday = monday - 1
  unload(profile, visit(sunday), when(sunday))
  const points = shipment(undefined, sunday).limits[0]
  const trips = Math.ceil(points / 35)
  for (let i = 0; i < trips; i++) {
    profile.fields[0].inventory = 35
    unload(profile, visit(sunday), when(sunday))
  }
  assert.equal(profile.truck.score, points)
  assert.equal(profile.fields[0].inventory, 4 + trips * 35 - points)
  const fresh = shipment(profile.truck, monday)
  assert.equal(fresh.previous, points)
  assert.equal(fresh.score, 0)
  assert.ok(fresh.loaded.every((n) => !n))
  unload(profile, visit(monday), when(monday))
  assert.equal(profile.truck.previous, points)
  assert.equal(profile.truck.total, profile.truck.score + points)
  const tomorrow = shipment(profile.truck, monday + 1)
  assert.equal(tomorrow.score, profile.truck.score)
  assert.equal(tomorrow.previous, points)
  assert.equal(shipment(profile.truck, monday + 14).previous, 0)
})

test('a wallet is counted once across live and checkpoint accounts, ties share rank', () => {
  const row = (wallet, rev, score, day = monday) => ({
    wallet,
    rev,
    truck: { ...shipment(undefined, day), score },
  })
  const farms = [
    row('a', 2, 100),
    row('b', 2, 100),
    row('a', 1, 20),
    row('c', 4, 80),
    row('d', 3, 300, monday - 1),
    row('e', 1, 0),
  ]
  assert.deepEqual(
    rankFarms(farms, monday).map((s) => [s.wallet, s.rank]),
    [
      ['a', 1],
      ['b', 1],
      ['c', 3],
    ],
  )
  assert.deepEqual(rankFarms(farms, monday, true), [{ wallet: 'd', points: 300, rank: 1 }])
})

test('v3 reads packed truck counts without aliasing legacy timers or checkpoint revision', () => {
  const bytes = new Uint8Array(chapterSize)
  bytes[0] = 3
  bytes.set([70, 68, 49], 273)
  const view = new DataView(bytes.buffer)
  view.setUint32(178, 992, true)
  view.setUint32(225, 1234567, true)
  view.setUint16(373, monday, true)
  view.setUint16(375, 600, true)
  bytes.set([0x21, 0x43, 0x65, 0x87, 0x09], 377)
  view.setUint16(382, 1400, true)
  const wallet = '1'.repeat(32)
  assert.equal(decodeFarm(bytes, wallet).truck, undefined)
  bytes.set([70, 68, 49], 472)
  const state = decodeFarm(bytes, wallet)
  assert.equal(state.checkpointRev, 992)
  assert.deepEqual(state.truck, {
    completed: 0,
    day: monday,
    score: 600,
    previous: 1400,
    total: 1234567,
    loaded: [1, 2, 3, 4, 5, 6, 7, 8, 9, 0],
  })
})

test('the old 61-crystal load carries over, including products that were previously capped', () => {
  const { profile } = demo()
  const day = 21000
  profile.truck = { day, loaded: [0, 10, 3, 8, 8, 0, 1, 0, 0, 2], score: 61, total: 61, previous: 0 }
  profile.fields[1].inventory = 10
  unload(profile, visit(day), when(day))
  assert.deepEqual(profile.truck.loaded, [4, 20, 3, 8, 8, 0, 1, 0, 0, 2])
  assert.equal(profile.truck.score, 75)
  assert.equal(profile.truck.bonusPaid, false)
})

test('old full orders have earned the bonus, matching the old totals on a new order has not', () => {
  for (const legacy of [true, false]) {
    const { profile } = demo()
    const day = 21000
    const score = legacy ? 200 : 140
    profile.truck = { day, loaded: [12, 10, 10, 8, 8, 4, 4, 3, 6, 2], score, total: score, previous: 0 }
    if (!legacy) profile.truck.bonusPaid = false
    unload(profile, visit(day), when(day))
    assert.equal(profile.truck.bonusPaid, legacy)
    for (let i = 0; i < 3; i++) {
      profile.fields[0].inventory = profile.fields[1].inventory = 35
      for (const [id, z] of [
        [0, 2],
        [2, 2],
        [3, 3],
        [4, 4],
        [5, 5],
        [6, 6],
        [10, 7],
        [11, 7],
      ])
        profile.fields[z].stock[id] = 35
      unload(profile, visit(day), when(day))
    }
    assert.equal(profile.truck.total, 1180)
    assert.equal(profile.truck.bonusPaid, true)
    assert.equal(shipment(profile.truck, day + 1).bonusPaid, false)
  }
})

test('v3 reads seven bits per item without changing the potato sales history', () => {
  const bytes = new Uint8Array(chapterSize)
  bytes[0] = 3
  bytes.set([70, 68, 49], 273)
  bytes.set([70, 68, 49], 472)
  const view = new DataView(bytes.buffer)
  view.setUint32(356, 42, true)
  view.setUint32(
    157,
    0xc0000000 | [7, 4, 4, 3, 4, 3, 1, 1, 2, 1].reduce((v, n, i) => v | (n << (3 * i)), 0),
    true,
  )
  bytes.set([0x88, 0x80, 0x08, 0x88, 0x08], 377)
  view.setUint16(373, 21002, true)
  const state = decodeFarm(bytes, '1'.repeat(32))
  assert.deepEqual(state.truck.loaded, [120, 72, 64, 56, 72, 48, 24, 24, 40, 16])
  assert.equal(state.truck.bonusPaid, true)
  assert.equal(state.fields[0].mixedSales, 0)
  assert.equal(state.fields[1].mixedSales, 42)
  assert.equal(shipment(state.truck, 21002).full, true)
})
