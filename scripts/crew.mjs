// Run a simultaneous shift using the same local wallet, production jobs, movement and
// delivery rules as the game. A source shared by several consumers is only hired once.
import { mock } from 'node:test'
import { assistant, stepAssistant } from '../src/assistant.js'
import { openPad, upgrades } from '../src/chapter.js'
import { detour, grainShift } from '../src/depot-workers.js'
import { isHire, helperSlot, gardenHire, shiftSeconds } from '../src/economy.js'
import { route } from '../src/estate.js'
import { farmhand, handAction, stepHand, storedBasket } from '../src/farmhand.js'
import { localFarm } from '../src/local-farm.js'
import { orderSize } from '../src/market.js'
import { penHand, stepPenHand } from '../src/pen-hands.js'
import { cargo, dispatchOrder, gardenRequest, imports, limit, quote, sitesAt, source, storageLimits } from '../src/supply.js'

export function suppliers(destinations) {
  const zones = new Set(destinations)
  for (const i of zones) for (const id of imports(i)) zones.add(source(id))
  return route.filter((i) => zones.has(i))
}

export function simulate(
  destinations,
  { carts = 1, level = 0, cart = 0, stocked = false, max = false, fps = 60 } = {},
) {
  const zones = carts ? suppliers(destinations) : destinations
  const cartCount = (i) => (Array.isArray(carts) ? 1 + Number(carts.includes(i)) : carts)
  const start = 1000,
    end = start + shiftSeconds,
    dt = 1 / fps
  let db = null
  const store = { getItem: () => db, setItem: (_, v) => (db = v) }
  localFarm(store)
  const p = JSON.parse(db)
  p.fields[0].inventory = 0
  p.frontier = route.length - 1
  p.active = destinations[0]
  const rows = {},
    hands = {},
    grain = []
  for (const i of zones) {
    const f = p.fields[i],
      d = f.depot
    const row = (rows[i] = { gross: 0, wages: 0, freight: 0, delivered: {} })
    d.level = level
    d.cart = cart
    if (stocked) for (const id of imports(i)) d.stock[id] = storageLimits[level]
    if (imports(i).length) {
      for (let k = 0; k < cartCount(i); k++) {
        row.freight += quote(i, d, k ? 14 : 4, start)
        if (!k) d.until = end
        else d.second = { until: end, id: 0, load: 0, arrival: 0 }
      }
    }
    f.until = Array(Math.max(6, upgrades[i].length)).fill(end)
    if (i < 2) {
      f.ready.fill(0)
      f.worker = true
      hands[i] = farmhand(f)
      row.wages = gardenHire[i]
      continue
    }
    for (const [j, [, cap, cost]] of upgrades[i].entries()) {
      if (!openPad(i, j)) continue
      if (isHire(i, j)) {
        row.wages += cost
        f.upgrades[j] = 1
      } else if (max) f.upgrades[j] = cap
    }
    if (i === 7 && max) f.site = 63
    if (i === 8) f.flags = 17
    f.handTimes = [0, 0]
    if (helperSlot[i] >= 0) {
      f.assistant = { at: start, stock: Array(12).fill(0) }
      hands[i] = [assistant()]
    } else if (i !== 8) hands[i] = [penHand(0), penHand(1)]
  }
  db = JSON.stringify(p)
  const g = localFarm(store)
  let s = g.state,
    at = start * 1000,
    now = start
  function update(zone, op, action) {
    const before = s.coins
    s = g.update(s.rev, op, action)
    const row = rows[zone]
    row.gross += s.coins - before
    if (!row.breakEven && row.gross >= row.wages + row.freight) row.breakEven = Math.ceil(at / 1000 - start)
  }
  const send = (h, zone, op, id) => update(zone, 16, { zone, op, at, x: h.x, z: h.z, id })
  function transport(i, second) {
    const d = s.fields[i].depot,
      c = second ? d.second : d
    // Arrival includes the trip over the map. Stop for the same unloading delay as logistics.tick.
    if (at < c.arrival * 1000 + 550) return
    if (c.load) {
      if (d.stock[c.id] >= limit(d)) return
      send(sitesAt(i)[1], i, second ? 16 : 7)
      const moved = s.fields[i].depot.stock[c.id] - d.stock[c.id]
      const totals = rows[i].delivered
      totals[c.id] = (totals[c.id] ?? 0) + moved
    } else {
      const request = cargo(s.fields, i, now, second)
      if (request) send(sitesAt(source(request.id))[0], i, second ? 15 : 6, request.id)
    }
  }
  function garden(i) {
    const f = s.fields[i],
      h = hands[i]
    const request = h.canSupply || h.storing ? gardenRequest(s.fields, i, now) : undefined
    const plot = stepHand(h, dt, orderSize(f.sales) - f.received, (j) => f.ready[j] <= at, null, request)
    if (plot === undefined || (plot === 20 && f.throwAt > at)) return
    if (plot === 'store') {
      send(h, i, 8)
      storedBasket(h, s.fields[i].hand.cargo)
      return
    }
    const sales = f.sales
    update(i, 1, [{ type: 'hand', zone: i, x: h.x, z: h.z, at, plot }])
    handAction(h, plot)
    if (s.fields[i].sales > sales) h.canSupply = true
  }
  const clock = mock.method(Date, 'now', () => at)
  try {
    const receivers = zones.filter((i) => imports(i).length).flatMap((i) =>
      Array.from({ length: cartCount(i) }, (_, k) => ({ i, second: k === 1 })),
    )
    for (let frame = 1; frame < shiftSeconds * fps; frame++) {
      at = start * 1000 + Math.round((frame * 1000) / fps)
      now = Math.floor(at / 1000)
      for (const { i, second, request } of dispatchOrder(receivers, s.fields, now)) {
        const d = s.fields[i].depot
        if (request || (second ? d.second : d).load) transport(i, second)
      }
      if (rows[8]) grainShift(grain, s, dt, null, send)
      for (const i of zones) {
        if (i === 8) continue
        if (i < 2) {
          garden(i)
          continue
        }
        for (const h of hands[i]) {
          if (detour(h, i, s.fields, dt, null, send)) continue
          const step = helperSlot[i] >= 0 ? stepAssistant : stepPenHand
          const action = step(h, s.fields[i], i, dt, at)
          if (action) {
            update(i, 11, action)
            h.wait = 0.52
          }
        }
      }
    }
  } finally {
    clock.mock.restore()
  }
  const sum = (key) => zones.reduce((n, i) => n + rows[i][key], 0)
  const gross = s.coins,
    wages = sum('wages'),
    freight = sum('freight')
  return { rows, gross, wages, freight, net: gross - wages - freight, share: (wages + freight) / gross }
}
