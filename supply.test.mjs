import { entrances, hallPads, warehouseState } from './src/warehouse.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localFarm } from './src/local-farm.js'
import {
  sitesAt,
  source,
  couriers,
  imports,
  journey,
  cargo,
  dispatchOrder,
  limit,
  bins,
  gardenRequest,
  needsStock,
} from './src/supply.js'
import { farmhand, handAction, stepHand, storedBasket } from './src/farmhand.js'
import { orderSize } from './src/market.js'
import { route, rank, unlocked } from './src/estate.js'
import { station, plots, buildSites } from './src/work-sites.js'
import { backpackContents, capacity } from './src/backpack.js'
import { itinerary, bridgeX, south, across, offset, adjacent } from './src/roads.js'
import { sale } from './src/rules.js'
import { basket, contact, feeder, nests, penAt } from './src/coop.js'
import { atJob, jobPoint, worldJobs } from './src/chapter.js'
import { dock, truckDay, truckGoods } from './src/truck.js'
import { simulate } from './scripts/crew.mjs'
import { Group } from 'three'
import { logistics } from './src/depot.js'
import { bakeArg, bakeLimit, ovenBatch } from './src/baking.js'

function game(t) {
  let at = 1900000000000,
    raw = null
  t.mock.method(Date, 'now', () => at)
  const db = { getItem: () => raw, setItem: (_, v) => (raw = v) }
  const load = () => localFarm(db, { demo: true })
  let g = load(),
    s = g.state
  const send = (kind, a) => (s = g.update(s.rev, kind, a))
  const edit = (fn) => {
    const p = JSON.parse(raw)
    fn(p)
    raw = JSON.stringify(p)
    g = load()
    return (s = g.state)
  }
  return {
    get s() {
      return s
    },
    get now() {
      return at / 1000
    },
    skip(sec) {
      at += sec * 1000
    },
    edit,
    reload: () => edit(() => {}),
    go: (i) => send(7, i),
    garden: (type, plot) => send(1, [{ type, plot, ...(type === 'pick' ? plots[plot] : sale), at }]),
    unload: () => send(15, { ...dock, at, day: truckDay(at) }),
    tend: (h, plot) => send(1, [{ type: 'hand', zone: 0, at, plot, x: h.x, z: h.z }]),
    visit(
      zone,
      op,
      id = 0,
      point = sitesAt(op === 6 || op === 15 ? source(id) : zone)[
        [0, 1, 2, 3, 4, 5, 0, 1, 0, 1, 0, 0, 1, 0, 4, 0, 1][op]
      ],
    ) {
      return send(16, { zone, op, id, ...point, at })
    },
    work(op, point = station(s.active, op), arg = 0) {
      return send(10, { op, arg, ...point, at })
    },
    baker: () => send(11, { zone: 6, op: 24, arg: 0, ...station(6, 4), at }),
  }
}

test('a second dairy cart waits for contested wheat instead of adding to surplus carrots', (t) => {
  const g = game(t)
  const { fields } = g.s
  const dairy = fields[5].depot
  const coop = fields[2].depot
  const carts = [{ i: 2, second: false }, { i: 5, second: true }]
  dairy.until = dairy.second.until = coop.until = g.now + 60
  dairy.stock[1] = fields[0].depot.stock[1] = 8
  const dairyCart = carts[1]
  dispatchOrder(carts, fields, g.now)
  assert.equal(dairyCart.request, undefined)
  fields[8].depot.stock[0] = 4
  coop.arrival = g.now - 1
  assert.equal(dispatchOrder(carts, fields, g.now)[0], dairyCart)
  assert.deepEqual(dairyCart.request, { id: 0, n: 4 })
  coop.arrival = 0
  dairy.id = 0
  dairy.load = 6
  assert.equal(dispatchOrder(carts, fields, g.now)[0].i, 2)
})

test('a parked cart gives the priority cart time to reach the wheat pickup', (t) => {
  const g = game(t)
  const { fields } = g.s
  const deliveries = []
  const routes = logistics(new Group())
  function tick() {
    g.skip(0.05)
    routes.tick(g.s, 0.05, g.now, null, (_, zone) => deliveries.push(zone))
  }
  const coop = fields[2].depot
  coop.until = g.now + 60
  coop.arrival = g.now - 2
  fields[8].depot.stock[0] = 4
  for (let j = 0; j < 20; j++) tick()
  assert.equal(deliveries[0], 2)
  deliveries.length = 0
  fields[5].depot.until = coop.until
  for (let j = 0; j < 20 && !deliveries.length; j++) tick()
  assert.equal(deliveries[0], 5)
})

test('two upgraded carts per destination supply every production line from empty shelves', () => {
  const { rows } = simulate(route, { carts: 2, max: true, level: 2, cart: 2 })
  for (const zone of couriers) {
    for (const id of imports(zone))
      assert.ok(rows[zone].delivered[id] > 0, 'Zone ' + zone + ' never received product ' + id)
  }
})

test('ten loaves bake across travel and reload, allowing partial pickup without resetting the oven', (t) => {
  const g = game(t)
  g.go(6)
  g.edit((p) => {
    p.fields[0].bag = 2
    p.fields[6].stock[4] = 20
    p.fields[6].stock[6] = 13
  })
  const oven = () => worldJobs(6, g.s, g.now).find((j) => j.op === 4)
  const start = (n) => g.work(4, station(6, 4), bakeArg(0, n))
  assert.equal(bakeLimit(g.s, oven().choices[0]), 10)
  assert.throws(() => start(11))
  assert.throws(() => g.work(4, sale, bakeArg(0, 10)))
  assert.equal(g.reload().stock[4], 20)
  start(10)
  assert.equal(g.s.stock[4], 0)
  assert.equal(oven().batch.left, 50)
  assert.throws(() => g.work(4))
  g.go(1)
  g.skip(13)
  g.reload()
  g.go(6)
  assert.equal(oven().batch.ready, 2)
  assert.throws(() => start(1))
  g.work(4)
  assert.equal(g.s.stock[6], 15)
  assert.equal(oven().batch.next, 2)
  g.skip(37)
  assert.equal(oven().batch.ready, 8)
  assert.equal(oven().amount, 5)
  g.work(4)
  assert.equal(g.s.stock[6], 20)
  assert.equal(oven().batch.ready, 3)
  assert.ok(oven().disabled)
  assert.throws(() => g.work(4))
  g.go(9)
  g.skip(10)
  g.work(7, jobPoint(9, g.s, { op: 7, arg: 2 }), 2)
  g.skip(10)
  g.work(7, jobPoint(9, g.s, { op: 7, arg: 2 }), 2)
  g.go(6)
  g.skip(10)
  g.work(4)
  assert.equal(g.s.stock[6], 19)
  assert.equal(ovenBatch(g.reload(), g.now), undefined)
  assert.equal(oven().choices.length, 4)
  assert.throws(() => g.work(4))
})

test('upgraded oven counts cakes individually and reserves a paid batch for the player', (t) => {
  const g = game(t)
  g.go(6)
  g.edit((p) => {
    const s = p.fields[6]
    s.upgrades[0] = 2
    s.stock[4] = 9
    s.stock[5] = 6
    s.stock[2] = 4
    s.coins = 5000
  })
  g.work(8, buildSites[6][8], 8)
  const cake = worldJobs(6, g.s, g.now)[0].choices[3]
  assert.equal(bakeLimit(g.s, cake), 2)
  assert.throws(() => g.work(4, station(6, 4), bakeArg(3, 3)))
  g.work(4, station(6, 4), bakeArg(3, 2))
  assert.deepEqual([g.s.stock[4], g.s.stock[5], g.s.stock[2]], [3, 2, 0])
  g.skip(12)
  assert.equal(ovenBatch(g.s, g.now).ready, 2)
  assert.throws(g.baker, /Invalid assistant visit/)
  g.work(4)
  assert.equal(g.s.stock[9], 2)
  assert.equal(g.s.extra, 2)
  assert.equal(g.s.sales, 0)
  assert.throws(() => bakeArg(0, 64))
  assert.throws(() => bakeArg(0, 0))
})

test('baking for stock spends only the chosen ingredients and leaves the customer order intact', (t) => {
  const g = game(t)
  g.go(6)
  g.edit((p) => {
    const s = p.fields[6]
    s.stock[4] = 8
    s.stock[5] = 4
    s.stock[2] = 3
    s.upgrades[0] = 1
  })
  const oven = () => worldJobs(6, g.s, g.now).find((j) => j.op === 4)
  for (const recipe of [3, 1, 2, 0]) {
    const { choices, requested } = oven()
    assert.equal(requested, 6)
    const choice = choices[recipe]
    assert.ok(!choice.disabled)
    const expected = [...g.s.stock]
    for (const [id, n] of choice.inputs) expected[id] -= n
    g.work(4, station(6, 4), choice.arg)
    assert.deepEqual(g.reload().stock, expected)
    assert.equal(oven().choices, undefined)
    assert.equal(oven().product, 6 + recipe)
    assert.equal(oven().wait, 4 + recipe)
    g.skip(oven().wait)
    g.work(4)
    expected[6 + recipe]++
    assert.deepEqual(g.s.stock, expected)
    assert.equal(g.s.sales, 0)
  }
  assert.ok(oven().choices.every((j) => j.disabled))
  assert.equal(g.s.flags & 15, 15)
})

test('starter equipment can supply all ten markets, every pastry and every truck product from crops', (t) => {
  const g = game(t)
  // Use only contacts the player can trigger. No stock, timers or orders are injected.
  function visit(zone, p, product) {
    g.skip(5)
    if (g.s.active !== zone) g.go(zone)
    if (zone === 2 || zone === 3) {
      const job = contact(g.s, p, g.now, zone)
      assert.ok(job, 'No pen contact in zone ' + zone)
      return g.work(job.op, p, job.arg)
    }
    if (plots.includes(p)) return g.work(0, p)
    const contactJob = worldJobs(zone, g.s, g.now).find((j) => !j.disabled && atJob(zone, g.s, j, p))
    const job = contactJob?.choices?.find((j) => j.product === product) ?? contactJob
    assert.ok(job && !job.disabled, 'No available job in zone ' + zone + ' at ' + JSON.stringify(p))
    if (product !== undefined) assert.equal(job.product, product)
    return g.work(job.op, p, job.arg)
  }
  function batch(zone, op, product) {
    const p = station(zone, op)
    visit(zone, p, product)
    g.skip(15)
    visit(zone, p, product)
  }
  function wheat() {
    g.skip(30)
    for (const j of [0, 19, 9]) {
      if (backpackContents(g.s.fields, g.s.active)[0] >= capacity(g.s)) break
      visit(8, plots[j])
    }
  }
  for (const zone of [0, 1]) {
    if (zone) g.go(zone)
    for (let j = 0; j < 6; j++) {
      g.skip(3)
      g.garden('pick', j)
    }
    for (let j = 0; j < 4; j++) {
      g.skip(3)
      g.garden('give')
    }
  }
  wheat()
  visit(8, sale)
  visit(2, feeder)
  for (let j = 0; j < 6; j++) {
    g.skip(6)
    const { eggs } = penAt(g.s, g.now)
    assert.ok(eggs)
    visit(2, nests.find((_, k) => eggs & (1 << k)))
  }
  visit(2, sale)
  for (const j of [0, 1]) visit(3, plots[j])
  visit(3, feeder)
  g.skip(16)
  visit(3, { ...basket, z: basket.z - 1.2 })
  visit(3, sale)
  wheat()
  for (let j = 0; j < 3; j++) batch(5, 3, 5)
  visit(5, sale)
  // Mill three sacks per trip. Save extra loaves for the festival and truck.
  for (let j = 0; j < 6; j++) {
    wheat()
    batch(4, 2, 4)
    if (!j) visit(4, sale)
    if (j >= 1 && j <= 4) batch(6, 4, 6)
  }
  visit(6, sale)
  for (const pastry of [7, 8, 9]) {
    batch(6, 4, pastry)
    visit(6, sale)
  }
  for (const j of [0, 2, 8, 10, 16, 18, 0, 2]) visit(7, plots[j])
  for (let j = 0; j < 5; j++) batch(7, 5, 11)
  visit(7, sale)
  for (let arg = 0; arg < 4; arg++) visit(9, jobPoint(9, g.s, { op: 7, arg }))
  assert.deepEqual(g.s.stalls, [1, 1, 1, 1])
  assert.equal(g.s.fields[6].flags & 15, 15)
  assert.ok(g.s.fields.every((f) => f.sales > 0))
  wheat()
  g.go(0)
  g.skip(10)
  const bag = backpackContents(g.s.fields, 0)
  for (const id of truckGoods) assert.ok(bag[id] > 0, 'Missing truck product ' + id)
  assert.deepEqual(g.unload().truck.loaded, truckGoods.map((id) => bag[id]))
})

test('grain reserves cover all live routes, including goods already in transit', (t) => {
  const g = game(t)
  const fields = g.s.fields
  const wheat = fields[8].depot
  const coop = fields[2].depot
  const mill = fields[4].depot
  const needs = () => needsStock(fields, 8, g.now)
  coop.until = mill.second.until = g.now + 30
  wheat.stock[0] = 9
  assert.ok(needs())
  mill.second.load = 1
  assert.ok(!needs())
  wheat.policy = 1
  assert.ok(needs())
  wheat.stock[0] = 19
  assert.ok(!needs())
  g.skip(30)
  wheat.stock[0] = 10
  assert.ok(!needs())
})

test('processors return to local sales once a batch is covered, regardless of shelf size', (t) => {
  const g = game(t)
  const fields = g.s.fields
  const bakery = fields[6].depot
  const mill = fields[4].depot
  bakery.level = mill.level = 2
  bakery.until = bakery.second.until = g.now + 60
  bakery.stock[4] = 1
  Object.assign(bakery, { id: 4, load: 1 })
  Object.assign(bakery.second, { id: 2, load: 2 })
  assert.ok(needsStock(fields, 4, g.now))
  mill.stock[4] = 1
  assert.ok(!needsStock(fields, 4, g.now))
  bakery.load = 0
  assert.ok(needsStock(fields, 4, g.now))
})

test('garden supply requires a live route, shelf space and room after incoming shipments', (t) => {
  const g = game(t)
  const fields = g.s.fields
  const src = fields[0].depot
  const dairy = fields[5].depot
  const request = () => gardenRequest(fields, 0, g.now)?.amount
  src.policy = 1
  assert.equal(request(), undefined)
  dairy.second.until = g.now + 30
  assert.equal(request(), 15)
  src.policy = 2
  assert.equal(request(), undefined)
  src.policy = 0
  assert.equal(request(), 5)
  dairy.until = g.now + 15
  assert.equal(request(), 10)
  dairy.stock[1] = limit(dairy) - 4
  dairy.id = 1
  dairy.load = 3
  assert.equal(request(), 1)
  src.stock[1] = 1
  assert.equal(request(), undefined)
  src.stock[1] = 0
  dairy.load++
  assert.equal(request(), undefined)
  dairy.load = 0
  g.skip(30)
  assert.equal(request(), undefined)
  fields[1].depot.policy = 2
  assert.equal(gardenRequest(fields, 1, g.now), undefined)
})

test('a carrot hand completes pickups in place and alternates paid sales with supply runs', (t) => {
  const g = game(t)
  g.edit(({ fields }) => {
    fields[0].worker = true
    fields[0].until = [g.now + 600]
    fields[5].depot.until = g.now + 600
  })
  const h = farmhand(g.s)
  const trips = []
  let picks = 0
  for (let frame = 0; frame < 1800 && trips.length < 3; frame++) {
    g.skip(0.025)
    const f = g.s.fields[0]
    const before = [h.x, h.z]
    const plot = stepHand(
      h,
      0.025,
      orderSize(f.sales) - f.received,
      (j) => f.ready[j] <= g.now * 1000,
      null,
      gardenRequest(g.s.fields, 0, g.now),
    )
    if (h.pick >= 0) assert.deepEqual([h.x, h.z], before)
    if (h.walk) assert.equal(h.pick, -1)
    if (plot === undefined) continue
    if (plot === 'store') {
      assert.equal(h.pick, -1)
      assert.equal(h.cargo, 5)
      const state = g.visit(0, 8, 0, h)
      storedBasket(h, state.hand.cargo)
      assert.equal(h.cargo, 0)
      trips.push('store')
      g.visit(5, 6, 1)
      continue
    }
    const state = g.tend(h, plot)
    handAction(h, plot)
    if (plot !== 20) picks++
    if (state.sales > f.sales) {
      h.canSupply = true
      trips.push('sale')
    }
  }
  assert.deepEqual(trips, ['sale', 'store', 'sale'])
  assert.equal(picks, 11)
  const saved = g.reload()
  assert.equal(saved.coins, 50024)
  assert.equal(saved.fields[5].depot.load, 5)
  assert.equal(saved.hand.cargo, 0)
  assert.equal(saved.inventory, 4)
})

test('a loaded garden hand sells instead if the transport shift ends or the dock is blocked', () => {
  for (const blocked of [false, true]) {
    const request = { amount: 4, point: sitesAt(0)[0] }
    const h = farmhand({ hand: { x: -2, z: -4, cargo: 4 } })
    h.storing = true
    const player = blocked ? request.point : null
    let action
    for (let tick = 0; tick < 200 && action === undefined; tick++)
      action = stepHand(h, 0.05, 4, () => false, player, blocked || tick < 20 ? request : undefined)
    assert.equal(action, 20)
    assert.equal(h.cargo, 4)
  }
})

test('walk wheat to the mill and bake bread with its flour, keeping other bag contents', (t) => {
  const g = game(t)
  g.go(8)
  g.work(0, plots[0])
  g.skip(2)
  assert.equal(g.work(0, plots[19]).stock[0], 6)
  g.go(4)
  assert.throws(() => g.work(0, plots[10]))
  assert.equal(g.work(2).stock[0], 0)
  g.skip(10)
  assert.equal(g.work(2).stock[4], 2)
  g.go(6)
  assert.throws(() => g.work(0, plots[10]))
  assert.throws(() => g.work(3))
  assert.equal(g.work(4).stock[4], 0)
  g.skip(5)
  assert.equal(g.work(4).stock[6], 1)
  g.go(9)
  const bag = backpackContents(g.s.fields, 9)
  assert.equal(bag[1], 4)
  assert.equal(bag[6], 1)
  assert.throws(() => g.work(4))
})
test('grain from Wheat Fields feeds the hens and carrots from home help make milk', (t) => {
  const g = game(t)
  g.go(8)
  g.work(0, plots[0])
  g.skip(2)
  g.work(0, plots[19])
  g.go(5)
  assert.equal(g.work(3).stock[1], 3)
  g.skip(15)
  assert.ok(g.work(3).stock[5] > 0)
  g.go(2)
  assert.throws(() => g.work(0, plots[0]))
  g.work(1, feeder)
  g.skip(8)
  assert.equal(g.work(12, nests[0]).stock[2], 1)
  assert.equal(g.go(6).stock[5] > 0, true)
})
test('paid upgrades require a visit, cap at tier two, and do not touch unrelated inventory', (t) => {
  const g = game(t)
  assert.throws(() => g.visit(0, 2, 0, sale))
  assert.throws(() => g.visit(1, 2))
  for (const n of [50, 100]) {
    g.skip(3)
    assert.equal(limit(g.visit(0, 2).depot), n)
  }
  assert.throws(() => g.visit(0, 2))
  assert.equal(g.s.coins, 50000 - 180 - 480)
  g.skip(1)
  assert.equal(g.visit(0, 0).inventory, 0)
  g.skip(1)
  assert.equal(g.visit(0, 1).inventory, 4)
  assert.throws(() => g.visit(0, 4))
})
for (const i of couriers)
  test('transport to zone ' + i + ' only consumes surplus, resumes once and finishes expired shifts', (t) => {
    const g = game(t)
    const ids = imports(i)
    g.edit((p) => {
      for (const id of ids) {
        const d = p.fields[source(id)].depot
        d.stock[id] = 17
        d.policy = 1
      }
    })
    g.go(i)
    const start = backpackContents(g.s.fields, i)
    assert.throws(() => g.visit(i, 6, ids[0]))
    g.visit(i, 4)
    g.skip(1)
    g.visit(i, 5)
    assert.equal(g.s.coins, 50000 - 60 - 320)
    for (const id of ids) {
      const req = cargo(g.s.fields, i, g.now)
      assert.deepEqual(req, { id, n: 7 })
      assert.equal(g.visit(i, 6, id).fields[source(id)].depot.stock[id], 10)
      assert.equal(g.reload().depot.load, 7)
      assert.throws(() => g.visit(i, 6, id))
      assert.throws(() => g.visit(i, 7))
      g.skip(id === ids.at(-1) ? 601 : journey(i, id))
      assert.equal(g.visit(i, 7).depot.stock[id], 7)
      assert.throws(() => g.visit(i, 7))
      g.skip(journey(i, id))
    }
    assert.deepEqual(backpackContents(g.s.fields, i), start)
    assert.ok(!cargo(g.s.fields, i, g.now))
    assert.equal(g.reload().depot.load, 0)
  })
test('a full depot defers unloading without destroying a shipment', (t) => {
  const g = game(t)
  g.edit((p) => (p.fields[8].depot.stock[0] = 10))
  g.go(2)
  g.visit(2, 4)
  g.visit(2, 6)
  g.edit((p) => (p.fields[2].depot.stock[0] = 19))
  g.skip(8)
  assert.equal(g.visit(2, 7).depot.load, 4)
  g.visit(2, 1)
  g.visit(2, 7)
  assert.equal(g.s.depot.load, 0)
  assert.equal(g.s.depot.stock[0] + g.s.stock[0], 24)
})
test('paid wheat workers harvest, stock and sell from their own baskets', (t) => {
  const g = game(t)
  g.go(8)
  assert.throws(() => g.visit(8, 10, 0, plots[0]))
  for (const k of [0, 4]) g.work(8, buildSites[8][k], k)
  const coins = g.s.coins
  g.skip(3)
  g.visit(8, 10, 0, plots[0])
  g.skip(2)
  g.visit(8, 10, 0, plots[19])
  g.skip(2)
  g.visit(8, 11)
  assert.equal(g.s.depot.stock[0], 6)
  g.visit(8, 12)
  g.skip(2)
  g.visit(8, 13, 0, sale)
  assert.ok(g.s.coins > coins)
  assert.equal(g.s.stock[0], 0)
  assert.equal(g.s.depot.loads[1], 2)
})
test('old saves keep purchased land, deposits, stock and best facility tiers exactly once', (t) => {
  const g = game(t)
  const m = g.edit((p) => {
    delete p.supply
    p.frontier = 7
    p.paid = 607
    p.fields[6].upgrades[2] = 2
    p.fields[9].upgrades[4] = 1
    p.fields[6].stored = 23
    p.fields[5].delivered = [1, 1, 2]
  })
  assert.equal(m.frontier, 8)
  assert.equal(m.paid, 0)
  assert.equal(m.coins, 50607)
  assert.equal(m.fields[2].stalls[1], 23)
  assert.equal(m.fields[2].upgrades[0], 2)
  assert.equal(m.fields[5].upgrades[0], 1)
  assert.equal(m.inventory, 6)
  assert.deepEqual(g.reload(), m)
})
test('new land is reachable at each unlock and all routes cross only open bridges', () => {
  for (const [index, i] of route.entries()) {
    assert.ok(bins[i].length)
    const prev = route[index - 1]
    if (index) assert.ok([adjacent(prev, true), adjacent(prev, false), across(prev)].includes(i))
    assert.equal(across(across(i)), i)
    for (const id of imports(i)) {
      const j = source(id)
      assert.ok(rank(j) < rank(i))
      const p = sitesAt(j)[0],
        q = sitesAt(i)[1],
        delta = offset(j, i)
      const path = itinerary(j, i, p, q)
      assert.ok(Math.abs(path(1).x - delta.x - q.x) < 1e-6)
      if (south(i) !== south(j)) {
        const cross = Array.from({ length: 200 }, (_, k) => path(k / 200)).find((v) => v.z > 10 && v.z < 12)
        assert.ok(Math.abs(cross.x - delta.x - bridgeX) < 1e-6)
        assert.ok(unlocked({ fields: route, frontier: index }, across(i)) || across(i) === 0)
      }
    }
  }
})

test('dairy balances wheat and carrots by servings, including worker stock and the other cart', (t) => {
  const g = game(t)
  g.go(5)
  g.visit(5, 4)
  g.edit((p) => {
    p.fields[8].depot.stock[0] = 20
    p.fields[0].depot.stock[1] = 20
  })
  for (const id of [0, 1, 0, 0, 1, 0]) {
    assert.equal(cargo(g.s.fields, 5, g.now).id, id)
    g.visit(5, 6, id)
    g.skip(30)
    g.visit(5, 7)
    g.skip(30)
  }
  assert.deepEqual(g.s.depot.stock.slice(0, 2), [20, 10])
  g.edit((p) => {
    const s = p.fields[5]
    s.depot.stock[0] = 7
    s.depot.stock[1] = 4
    p.fields[8].depot.stock[0] = 20
  })
  assert.equal(cargo(g.s.fields, 5, g.now).id, 0)
  g.edit((p) => {
    p.fields[5].assistant = { stock: [4, 0] }
  })
  assert.equal(cargo(g.s.fields, 5, g.now).id, 1)
})

test('bakery follows the current pastry and festival follows special stall orders', (t) => {
  const g = game(t)
  g.edit((p) => {
    for (const i of [6, 9]) {
      p.fields[i].depot.until = g.now + 600
      for (const id of imports(i)) p.fields[source(id)].depot.stock[id] = 20
    }
    const b = p.fields[6].depot.stock
    b[4] = 5
    b[2] = 4
    b[5] = 3
  })
  for (const [sales, id] of [4, 4, 5, 5].entries()) {
    g.edit((p) => {
      p.fields[6].sales = sales
    })
    assert.equal(cargo(g.s.fields, 6, g.now).id, id)
  }
  g.edit((p) => {
    p.fields[6].depot.stock[2] = 1
  })
  assert.equal(cargo(g.s.fields, 6, g.now).id, 2)
  g.edit((p) => {
    const f = p.fields[9]
    f.stalls[2] = 9
    for (const id of imports(9)) f.depot.stock[id] = id === 6 ? 6 : 4
  })
  assert.equal(cargo(g.s.fields, 9, g.now).id, 6)
})

for (const i of couriers)
  test('two independent cart shifts in zone ' + i, (t) => {
    const g = game(t)
    const id = imports(i)[0]
    g.edit((p) => {
      p.fields[source(id)].depot.stock[id] = 20
      p.fields[i].depot.stock[id] = 13
      delete p.fields[i].depot.second // old local save
    })
    g.go(i)
    assert.throws(() => g.visit(i, 14))
    g.visit(i, 4)
    g.skip(8)
    assert.throws(() => g.visit(i, 14, 0, sale))
    g.visit(i, 14)
    assert.equal(g.s.coins, 50000 - 2 * 60)
    assert.throws(() => g.visit(i, 14))
    g.visit(i, 6, id)
    assert.deepEqual(cargo(g.s.fields, i, g.now, true), { id, n: 2 })
    g.visit(i, 15, id)
    const d = g.reload().depot
    assert.deepEqual([d.load, d.second.load, d.second.until - d.until], [5, 2, 8])
    assert.equal(g.s.fields[source(id)].depot.stock[id], 13)
    assert.throws(() => g.visit(i, 16))
    g.skip(595)
    assert.equal(g.s.depot.until <= g.now, true)
    assert.equal(g.s.depot.second.until > g.now, true)
    g.visit(i, 7)
    g.visit(i, 4)
    assert.equal(g.s.depot.second.load, 2)
    g.skip(10)
    g.visit(i, 16)
    assert.throws(() => g.visit(i, 16))
    assert.equal(g.s.depot.stock[id], 20)
    assert.equal(g.s.coins, 50000 - 3 * 60)
  })

test('a second carrier takes carrots if wheat is en route and can finish a partial delivery', (t) => {
  const g = game(t)
  g.edit((p) => {
    p.fields[8].depot.stock[0] = 20
    p.fields[0].depot.stock[1] = 20
  })
  g.go(5)
  g.visit(5, 4)
  g.visit(5, 14)
  g.visit(5, 6, 0)
  assert.throws(() => g.visit(5, 15, 0))
  g.visit(5, 15, 1)
  g.edit((p) => {
    p.fields[5].depot.stock[1] = 19
  })
  g.skip(30)
  g.visit(5, 16)
  assert.equal(g.reload().depot.second.load, 4)
  g.visit(5, 1)
  g.visit(5, 16)
  assert.equal(g.s.depot.second.load, 0)
  assert.equal(g.s.depot.stock[1] + g.s.stock[1], 28)
})

function hall(g, op, id = 0, zone = g.s.active, alt = {}) {
  const inside = hallPads.find((p) => p.op === (op === 21 ? 18 : op) && p.id === id)
  g.skip(3)
  return g.visit(zone, op, id, { ...entrances.get(zone), inside, ...alt })
}

test('one warehouse across four entrances for all fourteen bag products', (t) => {
  const g = game(t)
  assert.deepEqual(Array.from(entrances.keys()).map(rank), [0, 3, 6, 9])
  const shelves = hallPads.filter((p) => p.op === 17)
  assert.equal(shelves.length, 14)
  g.edit((p) => {
    for (const { id, zone } of shelves) {
      if (zone < 2) p.fields[zone].inventory = 7
      else p.fields[zone].stock[id === 13 ? 0 : id] = 7
    }
  })
  const bag = () => backpackContents(g.s.fields, g.s.active)
  const stock = () => warehouseState(g.s.fields).stock
  assert.deepEqual(bag(), Array(14).fill(7))
  for (const { id } of shelves) {
    const expected = bag()
    expected[id] = 0
    hall(g, 17, id)
    assert.deepEqual(bag(), expected)
    assert.equal(stock()[id], 7)
  }
  for (const zone of [2, 5, 9]) {
    g.go(zone)
    g.reload()
    assert.deepEqual(stock(), Array(14).fill(7))
    for (const { id } of shelves) hall(g, 18, id)
    assert.deepEqual(bag(), Array(14).fill(7))
    assert.deepEqual(stock(), Array(14).fill(0))
    for (const { id } of shelves) hall(g, 17, id)
  }
})
test('warehouse checks both locations, current farm, unlock, available coins and per-product limits', (t) => {
  const g = game(t)
  g.edit((p) => {
    p.frontier = 0
    p.fields[0].coins = 179
    p.fields[0].depot.stock[1] = 19
  })
  assert.throws(() => hall(g, 18, 12))
  assert.throws(() => hall(g, 19))
  assert.throws(() => hall(g, 17, 1, 0, { x: 0 }))
  assert.throws(() => hall(g, 17, 1, 0, { inside: { x: 0, z: 0 } }))
  assert.throws(() => hall(g, 17, 1, 0, { inside: undefined }))
  assert.throws(() => hall(g, 17, 1, 2))
  const before = g.s.inventory
  assert.equal(hall(g, 17, 1).inventory, before - 1)
  assert.equal(g.s.depot.stock[1], 20)
  assert.equal(hall(g, 18, 1).inventory, 10)
  assert.equal(g.s.depot.stock[1], 10 + before - 1)
  assert.equal(g.s.coins, 179)
})
test('legacy upgrades, deliveries and reserves survive global expansion and rule change', (t) => {
  const g = game(t)
  g.edit((p) => {
    p.fields[5].depot.level = 1
    p.fields[5].depot.cart = 2
    p.fields[5].depot.policy = 1
    p.fields[2].depot.stock[0] = 6
    p.fields[4].depot.stock[0] = 7
    p.fields[8].depot.stock[0] = 3
  })
  const w = () => warehouseState(g.s.fields)
  assert.equal(w().limit, 50)
  assert.equal(w().policy, 3)
  assert.equal(w().delivered[0], 13)
  const coins = g.s.coins
  assert.equal(hall(g, 19).coins, coins - 480)
  assert.throws(() => hall(g, 19))
  g.reload()
  assert.equal(w().policy, 3)
  assert.equal(g.s.fields[5].depot.cart, 2)
  assert.ok(g.s.fields.every((f) => f.depot.level === 2))
  for (const policy of [2, 0, 1, 2]) {
    hall(g, 20)
    assert.ok(g.s.fields.every((f) => f.depot.policy === policy))
  }
  hall(g, 18, 0)
  hall(g, 18, 0)
  assert.equal(w().delivered[0], 13)
  hall(g, 21, 0)
  assert.equal(w().delivered[0], 6)
  assert.equal(backpackContents(g.s.fields, 0)[0], 10)
})

test('bread then cake keeps baking across farms and reloads even if the bread compartment fills up', (t) => {
  const g = game(t)
  g.go(6)
  g.edit((p) => {
    p.fields[0].bag = 5
    const s = p.fields[6]
    s.stock[4] = 35
    s.stock[2] = s.stock[5] = 10
    s.stock[6] = 34
  })
  const bake = (id, count) => g.work(4, station(6, 4), bakeArg(id, count))
  bake(0, 10)
  g.skip(3)
  assert.throws(() => bake(3, 6))
  bake(3, 5)
  assert.equal(ovenBatch(g.s, g.now).left, 87)
  assert.deepEqual([g.s.stock[4], g.s.stock[2], g.s.stock[5]], [0, 0, 0])
  g.go(1)
  g.skip(54)
  g.reload()
  g.go(6)
  const queue = () => ovenBatch(g.s, g.now)
  assert.deepEqual(
    queue().entries.map((e) => e.ready),
    [10, 0],
  )
  assert.equal(queue().next, 1)
  g.skip(1)
  g.work(4)
  assert.deepEqual([g.s.stock[6], g.s.stock[9], g.s.extra], [35, 1, 1])
  assert.equal(queue().left, 32)
  assert.throws(() => g.work(4))
  g.skip(32)
  g.work(4)
  assert.equal(g.s.extra, 5)
  assert.equal(queue().ready, 9)
  g.edit((p) => (p.fields[6].stock[6] = 0))
  g.work(4)
  assert.equal(g.s.stock[6], 9)
  assert.equal(queue(), undefined)
})

test('four oven slots retain individual speeds, charge once and never use idle time for new batches', (t) => {
  const g = game(t)
  g.go(6)
  g.edit((p) => {
    p.fields[0].bag = 3
    const s = p.fields[6]
    s.stock[4] = 25
    s.stock[5] = s.stock[2] = 5
  })
  const bake = (id, count) => g.work(4, station(6, 4), bakeArg(id, count))
  bake(1, 1)
  g.skip(60)
  g.edit((p) => (p.fields[6].upgrades[0] = 1))
  bake(2, 1)
  g.edit((p) => (p.fields[6].upgrades[0] = 2))
  bake(0, 2)
  bake(0, 3)
  assert.throws(() => bake(0, 1))
  assert.equal(g.reload().stock[4], 12)
  assert.equal(ovenBatch(g.s, g.now).left, 21)
  g.work(4)
  assert.deepEqual(g.s.stock.slice(6, 10), [0, 1, 0, 0])
  assert.deepEqual(
    ovenBatch(g.reload(), g.now).entries.map((e) => e.interval),
    [6, 3, 3],
  )
  g.skip(21)
  g.work(4)
  assert.deepEqual(g.s.stock.slice(6, 10), [5, 1, 1, 0])
  assert.equal(g.s.flags & 15, 7)
  assert.equal(ovenBatch(g.s, g.now), undefined)
})
