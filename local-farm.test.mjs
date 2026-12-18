import { buildSites } from './src/work-sites.js'
import { land, gardenHire } from './src/economy.js'
import { landCost, landPad, pads } from './src/estate.js'
import { penHand, stepPenHand } from './src/pen-hands.js'
import { resolveFences, penFences } from './src/pen-fences.js'
import { farmhand, handAction, stepHand } from './src/farmhand.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demoKey, localFarm } from './src/local-farm.js'
import { useTestWallet, gameLink } from './src/wallets.js'
import { jobsFor, upgrades, upgradeOffer, crewReady, jobPoint } from './src/chapter.js'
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
    'pocket-harvest-tau.vercel.app',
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
  assert.equal(demo.state.frontier, 6)
  assert.equal(demo.state.coins, 50000)
  assert.throws(() => demo.update(0, 7, 7))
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
  const pay = { plot: 2, ...landPad, at: Date.now() }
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
  const opened = resumed.update(4, 7, 2)
  assert.equal(opened.paid, 0)
  assert.equal(opened.coins, 75)
  assert.equal(opened.frontier, 2)
})

test('local Adventure plays through all ten islands, with saved hires, stock and XP', () => {
  const db = storage()
  const key = 'pocket-harvest.local.v1'
  localFarm(db)
  const funded = JSON.parse(db.getItem(key))
  funded.fields[0].coins = land.reduce((a, b) => a + b) + 30000
  db.setItem(key, JSON.stringify(funded))
  const farm = localFarm(db)
  let s = farm.state,
    at = Date.now()
  const update = (op, data) => {
    s = farm.update(s.rev, op, data)
  }
  function buyLand(plot) {
    const start = s.coins
    assert.throws(() => update(7, plot))
    while (s.frontier < plot) update(12, { ...landPad, plot, at: (at += 2000) })
    assert.equal(s.coins, start - landCost(plot))
    assert.equal(s.active, plot - 1)
    update(7, plot)
  }
  for (let i = 0; i < 2; i++) {
    for (let count = 0; count < 30 && !(s.stars[i] & 1); count++) {
      if (!s.bag && s.coins >= 20) update(1, [{ type: 'pad', plot: 0, ...pads[0], at }])
      const n = orderSize(s.sales)
      const batch = []
      for (let j = s.inventory; j < n; j++) {
        const plot = i === 0 ? j : Math.floor(j / 2) * 4 + (j % 2) + (s.sales % 2) * 2
        batch.push({ type: 'pick', plot, ...plotAt(plot), at: (at += 200) })
      }
      at += 3000
      for (let j = 0; j < n; j++) batch.push({ type: 'give', ...sale, at: (at += 200) })
      at += 30000
      update(1, batch)
      if (!s.worker && s.coins >= gardenHire[i]) {
        const coins = s.coins
        update(1, [{ type: 'pad', plot: 3, x: 1.45, z: -2.72, at }])
        assert.equal(s.coins, coins - gardenHire[i])
        assert.ok(s.worker)
        assert.throws(() => update(2))
      }
    }
    assert.ok(s.stars[i] & 1)
    buyLand(i + 1)
  }
  const valley = s.fields[0]
  for (let i = 2; i < 10; i++) {
    assert.equal(s.active, i)
    assert.ok(s.coins > 0)
    for (let n = 0; s.mask !== 7 && n < 1500; n++) {
      at += 10000
      const now = Math.floor(at / 1000)
      const buy = upgrades[i].findIndex(
        ([, max], arg) => s.upgrades[arg] < max && s.coins >= upgradeOffer(i, arg, s)[2],
      )
      if (i === 3 && buy < 0) {
        const { stored } = penAt(s, now, i)
        const point = s.stock[3] ? sale : stored ? basket : s.stock[0] ? feeder : { x: -2.1, z: -5.3 }
        update(10, { ...contact(s, point, now, i), ...point, at })
        continue
      }
      if (i === 2 && buy < 0) {
        const { eggs } = penAt(s, now)
        const point = s.stock[2]
          ? sale
          : eggs
            ? nests.find((p, k) => eggs & (1 << k))
            : s.stock[0]
              ? feeder
              : { x: -2.1, z: -5.3 }
        const action = { ...contact(s, point, now), ...point, at }
        update(10, action)
        if (action.op === 1 && s.sales === 0) {
          assert.ok(s.stalls[0] > 0 && !s.stock[0])
          assert.deepEqual(localFarm(db).state, s)
          assert.throws(() => update(10, { op: 12, arg: 0, ...nests[0], at }))
        }
        continue
      }
      const job =
        buy >= 0
          ? { op: 8, arg: buy }
          : i === 8 && crewReady(s, now)
            ? { op: 9, arg: 0 }
            : jobsFor(i, s, now, i === 9 ? s.sales % 4 : 0).next
      if (job.disabled) continue
      const { x, z } = jobPoint(i, s, job, now) ?? { x: 0, z: 0 }
      update(10, { op: job.op, arg: job.arg, x, z, at })
    }
    assert.equal(s.mask, 7, 'island ' + i)
    if (i < 9) buyLand(i + 1)
  }
  const xp = s.xp
  const inventory = valley.inventory + s.stock[1]
  update(7, 0)
  assert.equal(s.xp, xp)
  assert.deepEqual(s.fields[0], { ...valley, inventory, coins: s.coins })
  assert.deepEqual(localFarm(db).state, s)
})

test('one estate preserves mixed cargo and pays only the matching line, with local helpers', () => {
  const db = storage()
  const key = 'pocket-harvest.local.v1'
  localFarm(db)
  const data = JSON.parse(db.getItem(key))
  Object.assign(data.fields[0], { sales: 14, inventory: 2, coins: 32, bag: 0 })
  Object.assign(data.fields[1], { coins: 288, bag: 0 })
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
  assert.equal(s.coins, 328)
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
  assert.equal(s.coins, 308)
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
  Object.assign(profile.fields[1], { inventory: 2, coins: 460 })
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
  for (const zone of [2, 3]) {
    const db = storage()
    const key = 'pocket-harvest.local.v1'
    localFarm(db)
    const p = JSON.parse(db.getItem(key))
    p.frontier = p.active = zone
    p.fields[zone].coins = zone === 2 ? 750 : 650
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
    assert.equal(s.coins, zone === 2 ? 300 : 260)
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
  for (const zone of [2, 3]) {
    const db = storage()
    const game = localFarm(db)
    const key = 'pocket-harvest.local.v1'
    const p = JSON.parse(db.getItem(key))
    p.frontier = p.active = zone
    p.fields[zone].coins = zone === 2 ? 750 : 650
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
