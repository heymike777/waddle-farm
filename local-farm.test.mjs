import { buildSites } from './src/work-sites.js'
import { land, gardenHire, costs } from './src/economy.js'
import { landCost, landPad, pads } from './src/estate.js'
import { penHand, stepPenHand } from './src/pen-hands.js'
import { resolveFences, penFences } from './src/pen-fences.js'
import { farmhand, handAction, stepHand } from './src/farmhand.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demoKey, localFarm } from './src/local-farm.js'
import { useTestWallet, gameLink } from './src/wallets.js'
import { jobsFor, upgrades, upgradeOffer, jobPoint } from './src/chapter.js'
import { orderSize } from './src/market.js'
import { penAt, basket, feeder, nests, contact } from './src/coop.js'
import { plotAt, sale } from './src/rules.js'

test('test wallets are limited to loopback and Devnet remains available on the same origin', () => {
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    const url = new URL('http://' + host + ':5183/#delivery')
    assert.ok(useTestWallet(url))
    url.search = '?private=xyz&wallet=devnet'
    assert.ok(!useTestWallet(url))
    assert.equal(gameLink(url, true), url.origin + '/?wallet=devnet#delivery')
  }
  for (const host of [
    'waddle.farm',
    'www.waddle.farm',
    'waddle-farm.vercel.app',
    'localhost.example.com',
    '127.0.0.1.example.org',
    '192.168.1.1',
  ]) {
    const url = new URL('https://' + host + '/?wallet=local')
    assert.ok(!useTestWallet(url))
    assert.equal(gameLink(url, false), url.origin + '/')
  }
})

function storage() {
  const data = new Map()
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }
}
test('the demo has its own farm, normal deposits and working travel across all ten zones', () => {
  const db = storage()
  const original = localFarm(db)
  const open = () => localFarm(db, { demo: true })
  const demo = open()
  assert.notEqual(demo.wallet, original.wallet)
  assert.equal(demo.state.frontier, 9)
  assert.equal(demo.state.coins, 50000)
  assert.throws(() => demo.update(0, 7, 10))
  let state = demo.update(0, 1, [{ type: 'pad', ...pads[1], plot: 3, at: Date.now() }])
  let coins = 50000 - gardenHire[0]
  assert.equal(state.coins, coins)
  for (let zone = 1; zone < land.length; zone++) {
    if (zone > state.frontier) {
      assert.throws(() => demo.update(state.rev, 12, { plot: zone, x: 0, z: 0, at: Date.now() }))
      for (let n = 0; n < landCost(zone); n += 1000)
        state = demo.update(state.rev, 12, { plot: zone, ...landPad, at: Date.now() })
      coins -= landCost(zone)
    }
    state = demo.update(state.rev, 7, zone)
    assert.equal(state.active, zone)
    assert.equal(state.coins, coins)
  }
  assert.deepEqual(open().state, state)
  assert.deepEqual(localFarm(db).state, original.state)
  db.setItem(demoKey, null)
  assert.equal(open().state.coins, 50000)
  assert.throws(() => demo.update(state.rev, 7, 0), /changed/)
})

test('local wallet keeps partial orders across refresh and detects stale tabs', () => {
  const db = storage()
  const a = localFarm(db)
  const b = localFarm(db)
  assert.equal(b.wallet, a.wallet)
  assert.notEqual(a.wallet, localFarm(storage()).wallet)
  const give = { type: 'give', ...sale, at: Date.now() }
  a.update(0, 1, [give])
  assert.throws(() => b.update(0, 1, [give]), /changed/)
  const c = localFarm(db)
  assert.equal(c.state.received, 1)
  assert.equal(c.state.inventory, 3)
  assert.equal(c.state.coins, 0)
  const settled = c.update(1, 1, [give, give, give])
  assert.equal(settled.coins, 16)
  assert.equal(settled.xp, 14)
  assert.throws(() => c.update(2, 2))
  assert.throws(() => c.update(2, 7, 1))
  assert.deepEqual(localFarm(db).state, settled)
})

test('a deposit survives reload and old saves keep only the zones they unlocked', () => {
  const db = storage(),
    key = 'pocket-harvest.local.v1'
  localFarm(db)
  const p = JSON.parse(db.getItem(key))
  delete p.frontier
  delete p.paid
  Object.assign(p.fields[0], { sales: 14, coins: 75 })
  db.setItem(key, JSON.stringify(p))
  const game = localFarm(db)
  assert.equal(game.state.frontier, 1)
  const pay = { plot: 8, ...landPad, at: Date.now() }
  assert.throws(() => game.update(0, 12, pay))
  game.update(0, 7, 1)
  assert.throws(() => game.update(1, 12, { ...pay, x: 0 }))
  assert.throws(() => game.update(1, 12, { ...pay, plot: 3 }))
  game.update(1, 12, pay)
  const resumed = localFarm(db)
  assert.equal(resumed.state.coins, 0)
  assert.equal(resumed.state.paid, 75)
  assert.throws(() => resumed.update(1, 12, pay))
  assert.throws(() => resumed.update(2, 12, pay))
  assert.throws(() => resumed.update(2, 7, 2))
  const saved = JSON.parse(db.getItem(key))
  Object.assign(saved.fields[1], { sales: 20, coins: landCost(2) })
  db.setItem(key, JSON.stringify(saved))
  assert.equal(localFarm(db).state.frontier, 1)
  for (let n = 2; n < 4; n++) resumed.update(n, 12, pay)
  assert.throws(() => resumed.update(4, 12, pay))
  const opened = resumed.update(4, 7, 8)
  assert.equal(opened.paid, 0)
  assert.equal(opened.coins, 75)
  assert.equal(opened.frontier, 2)
})

test('all ten zones open in dependency order with one saved deposit ledger', () => {
  const db = storage(),
    key = 'pocket-harvest.local.v1'
  localFarm(db)
  const p = JSON.parse(db.getItem(key))
  p.fields[0].coins = 70000
  db.setItem(key, JSON.stringify(p))
  let s = localFarm(db).state
  for (const [index, i] of [1, 8, 2, 3, 4, 5, 6, 7, 9].entries()) {
    const coins = s.coins
    assert.throws(() => localFarm(db).update(s.rev, 7, i))
    for (let n = 0; n < landCost(i); n += 1000)
      s = localFarm(db).update(s.rev, 12, { plot: i, ...landPad, at: Date.now() })
    assert.equal(s.frontier, index + 1)
    assert.equal(s.coins, coins - landCost(i))
    s = localFarm(db).update(s.rev, 7, i)
    assert.equal(s.active, i)
    assert.deepEqual(localFarm(db).state, s)
  }
})

test('one estate preserves mixed cargo and pays only the matching line, with local helpers', () => {
  const db = storage()
  const key = 'pocket-harvest.local.v1'
  localFarm(db)
  const data = JSON.parse(db.getItem(key))
  Object.assign(data.fields[0], { sales: 14, inventory: 2, coins: 32, bag: 0 })
  Object.assign(data.fields[1], { coins: 488, bag: 0 })
  data.frontier = 1
  data.fields[2].coins = 8
  db.setItem(key, JSON.stringify(data))
  const game = localFarm(db)
  let s = game.state
  const visit = (i) => {
    s = game.update(s.rev, 7, i)
  }
  const act = (...items) => {
    s = game.update(s.rev, 1, items)
  }
  let at = Date.now()
  const pick = (plot) => ({ type: 'pick', plot, ...plotAt(plot), at: (at += 200) })
  const sell = () => ({ type: 'give', ...sale, at: (at += 2000) })
  const pad = (plot, x = pads[0].x, z = pads[0].z) => ({ type: 'pad', plot, x, z, at: (at += 3000) })
  assert.equal(s.coins, 528)
  visit(1)
  act(pick(2), pick(3))
  act(pick(6))
  assert.equal(s.inventory, 3)
  assert.throws(() => act(pad(0, 0)), /Unavailable/)
  assert.throws(() => act(pad(0)), /Unavailable/)
  visit(0)
  act(pad(0))
  assert.throws(() => act(pad(0)), /Unavailable/)
  visit(1)
  act(pick(7))
  act(sell(), sell())
  assert.equal(s.received, 2)
  assert.equal(s.coins, 508)
  visit(0)
  assert.equal(s.inventory, 2)
  assert.equal(s.bag, 1)
  act(pad(3, 1.45, -2.72))
  act(sell(), sell())
  assert.equal(s.received, 2)
  assert.throws(() => act(sell()), /matching crop/)
  visit(1)
  assert.equal(s.received, 2)
  assert.equal(s.worker, false)
  assert.equal(s.fields[0].worker, true)
  act(sell(), sell())
  assert.equal(s.coins, 32)
  assert.equal(s.sales, 1)
  assert.equal(s.fields[0].received, 2)
  assert.deepEqual(localFarm(db).state, s)
})

test('a hired potato hand walks to ripe plants and finishes a shared order from another zone', () => {
  const db = storage(),
    key = 'pocket-harvest.local.v1'
  localFarm(db)
  const profile = JSON.parse(db.getItem(key))
  profile.frontier = profile.active = 1
  Object.assign(profile.fields[0], { inventory: 0, sales: 20 })
  Object.assign(profile.fields[1], { inventory: 2, coins: gardenHire[1] })
  db.setItem(key, JSON.stringify(profile))
  const game = localFarm(db)
  let s = game.state,
    at = Date.now()
  const act = (action) => {
    s = game.update(s.rev, 1, [action])
  }
  const hand = { type: 'hand', zone: 1 }
  assert.throws(() => act({ ...hand, plot: 2, ...plotAt(2), at }))
  act({ type: 'pad', plot: 3, x: 1.45, z: -2.72, at })
  act({ type: 'give', ...sale, at: (at += 200) })
  const h = farmhand(s)
  const player = s.position
  let picks = 0
  for (let n = 0; n < 600 && !s.coins; n++) {
    at += 25
    const f = s.fields[1]
    const plot = stepHand(h, 0.025, orderSize(f.sales) - f.received, (j) => f.ready[j] <= at)
    if (plot === undefined) continue
    const action = { ...hand, plot, x: h.x, z: h.z, at }
    act(action)
    handAction(h, plot)
    if (plot !== 20) {
      picks++
      assert.equal(s.fields[1].ready[plot] - at, 24000)
      assert.throws(() => act({ ...action, at: at + 300 }), /Unavailable crop/)
      assert.equal(localFarm(db).state.fields[1].hand.cargo, picks)
      if (picks === 2) s = game.update(s.rev, 7, 0)
    }
  }
  assert.equal(picks, 3)
  assert.equal(s.active, 0)
  assert.equal(s.coins, 24)
  assert.equal(s.fields[1].sales, 1)
  assert.equal(s.fields[1].inventory, 1)
  assert.equal(s.fields[1].hand.cargo, 0)
  assert.deepEqual(s.fields[1].position, player)
  assert.throws(() => act({ ...hand, plot: 20, ...sale, at: at + 2000 }), /Unavailable delivery/)
})

test('a saved carrot cannot be picked again before its own deadline', () => {
  const db = storage()
  const farm = localFarm(db)
  const at = Date.now()
  const pick = (time) => ({ type: 'pick', plot: 0, ...plotAt(0), at: time })
  const s = farm.update(farm.state.rev, 1, [
    { type: 'give', ...sale, at },
    { type: 'give', ...sale, at: at + 200 },
    pick(at + 3000),
  ])
  const restored = localFarm(db)
  assert.equal(restored.state.ready[0], at + 28000)
  assert.throws(() => restored.update(s.rev, 1, [pick(at + 27999)]), /Unavailable crop/)
  assert.equal(restored.update(s.rev, 1, [pick(at + 28000)]).inventory, 4)
})

test('pen staff use their own baskets across reloads and pay the active zone for real orders', () => {
  for (const zone of [3]) {
    const db = storage()
    const key = 'pocket-harvest.local.v1'
    localFarm(db)
    const p = JSON.parse(db.getItem(key))
    p.frontier = 9
    p.active = zone
    p.fields[zone].coins = costs[zone][zone][0] + costs[zone][zone + 1][0]
    p.fields[zone].stock[0] = 14
    p.fields[zone].stock[zone] = 3
    db.setItem(key, JSON.stringify(p))
    let game = localFarm(db)
    let s = game.state
    const hire = (arg) => {
      s = game.update(s.rev, 10, { op: 8, arg, at: 10000, ...buildSites[zone][arg] })
    }
    const crew = (op, arg, point, t) => {
      s = game.update(s.rev, 11, { zone, op, arg, ...point, at: t * 1000 })
    }
    assert.throws(() => crew(14, 0, plotAt(0), 11))
    hire(zone + 1)
    assert.equal(s.coins, costs[zone][zone][0])
    assert.throws(() => hire(zone + 1))
    hire(zone)
    assert.equal(s.coins, 0)
    assert.throws(() => crew(14, 0, plotAt(0), 11))
    crew(14, 0, plotAt(0), 12)
    assert.ok(s.jobs[1] > 0)
    game = localFarm(db)
    s = game.update(s.rev, 7, 0)
    crew(15, 0, feeder, 14)
    assert.throws(() => crew(15, 0, feeder, 16))
    assert.throws(() => crew(16, 6, basket, 17))
    if (zone === 2) {
      crew(16, 0, nests[0], 20)
      crew(16, 1, nests[1], 22)
    } else crew(16, 6, basket, 22)
    crew(17, 0, sale, 24)
    assert.throws(() => crew(17, 0, sale, 24))
    assert.equal(s.coins, zone === 2 ? 24 : 27)
    assert.equal(s.active, 0)
    const pen = s.fields[zone]
    assert.equal(pen.sales, 1)
    assert.equal(pen.units, zone)
    assert.equal(pen.stock[0], 14)
    assert.equal(pen.stock[zone], 3)
    assert.deepEqual(pen.position, { ...buildSites[zone][zone], at: 10000 })
    assert.deepEqual(localFarm(db).state, s)
  }
})

test('both beavers work for one ten-minute shift without crossing fences or using the player bag', () => {
  for (const zone of [3]) {
    const db = storage()
    const game = localFarm(db)
    const key = 'pocket-harvest.local.v1'
    const p = JSON.parse(db.getItem(key))
    p.frontier = 9
    p.active = zone
    p.fields[zone].coins = costs[zone][zone][0] + costs[zone][zone + 1][0]
    p.fields[zone].stock[0] = 42
    p.fields[zone].stock[zone] = 13
    db.setItem(key, JSON.stringify(p))
    let s = game.state
    const hands = [penHand(0), penHand(1)]
    for (const arg of [zone, zone + 1])
      s = game.update(s.rev, 10, { op: 8, arg, at: 1e6, ...buildSites[zone][arg] })
    for (let i = 1; i < 12000; i++) {
      for (const h of hands) {
        const action = stepPenHand(h, s, zone, 0.05, 1e6 + i * 50)
        const checked = { x: h.x, z: h.z }
        resolveFences(checked, penFences(zone))
        assert.ok(Math.hypot(checked.x - h.x, checked.z - h.z) < 0.001)
        if (!action) continue
        s = game.update(s.rev, 11, action)
        h.wait = 0.52
      }
    }
    assert.equal(s.stock[0], 42)
    assert.equal(s.stock[zone], 13)
    assert.ok(s.sales > 30)
    assert.equal(s.coins, s.units * (zone === 2 ? 12 : 9))
    assert.ok(s.mask & 1)
  }
})

for (const overflow of [false, true]) {
  test('Devnet coop route with ' + (overflow ? 'paid nests and overflow' : 'starter nests'), async (t) => {
    const { coopRun } = await import('./scripts/coop-run.mjs')
    const db = storage()
    const key = 'pocket-harvest.local.v1'
    localFarm(db)
    const p = JSON.parse(db.getItem(key))
    p.active = p.frontier = 1
    p.paid = 300
    p.fields[0].inventory = 0
    p.fields[1].coins = landCost(8) + landCost(2) - p.paid + (overflow ? 320 : 0)
    db.setItem(key, JSON.stringify(p))
    let clock = Date.now()
    t.mock.method(Date, 'now', () => clock)
    const game = localFarm(db)
    let s = game.state
    const paid = [],
      visits = []
    const update = (op, payload) => {
      if (op === 12) paid.push([s.active, payload.plot])
      if (op === 10) visits.push([s.active, payload.op])
      s = game.update(s.rev, op, payload)
    }
    await coopRun(
      () => s,
      update,
      () => assert.fail('Budget already funded'),
      overflow,
      (ms) => {
        clock += ms
      },
    )
    assert.deepEqual(paid, [
      [1, 8],
      [8, 2],
      [8, 2],
    ])
    assert.ok(visits.some(([i, op]) => i === 8 && op === 0))
    assert.ok(visits.some(([i, op]) => i === 2 && op === 1))
    assert.ok(visits.some(([i, op]) => i === 2 && op === (overflow ? 13 : 12)))
    assert.equal(s.upgrades[4], overflow ? 2 : 0)
    assert.equal(s.sales, 1)
    assert.equal(s.coins, 24)
    assert.equal(localFarm(db).state.coins, 24)
  })
}
