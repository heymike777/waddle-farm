// Reproducible baseline, not a forecast of player behaviour. Run with node scripts/economy.mjs.
// Use the actual wallet and routes, no network. Start each 10-minute run with ripe crops,
// one stocked depot per importing zone and no coins. Treat installed upgrades as sunk costs.
import { grainShift, detour } from '../src/depot-workers.js'
import { imports, sitesAt, storageLimits } from '../src/supply.js'
import { route, landCost } from '../src/estate.js'
import { mock } from 'node:test'
import { assistant, stepAssistant } from '../src/assistant.js'
import { capacity } from '../src/backpack.js'
import { localFarm } from '../src/local-farm.js'
import { stepHand, farmhand, handAction } from '../src/farmhand.js'
import { penHand, stepPenHand } from '../src/pen-hands.js'
import { penAt, penPlots, feeder, basket, nests } from '../src/coop.js'
import { penRoute, penObstacles } from '../src/pen-fences.js'
import { orderSize, queueDelay } from '../src/market.js'
import { openPad, upgrades, farms, jobsFor, jobPoint } from '../src/chapter.js'
import { plots, cropAt, plotEnd, station } from '../src/work-sites.js'
import { sale } from '../src/rules.js'
import { millAt } from '../src/mill.js'
import { bag, isHire, helperSlot, gardenHire, shiftSeconds } from '../src/economy.js'
const start = 1e6,
  end = start + shiftSeconds * 1000
const fps = 60,
  dt = 1 / fps
function run(z, max, staff, level = storageLimits.length - 1, stocked = true) {
  let db = null
  const store = { getItem: () => db, setItem: (_, v) => (db = v) }
  localFarm(store)
  const p = JSON.parse(db)
  p.fields[0].inventory = 0
  p.frontier = 9
  p.active = z
  p.fields[0].bag = max ? bag.length : 0
  const f = p.fields[z]
  f.depot.level = level
  for (const id of imports(z)) f.depot.stock[id] = stocked ? storageLimits[level] : 0
  let wages = 0
  if (z < 2) {
    f.ready.fill(0)
    f.inventory = 0

    if (staff) {
      f.worker = true
      wages = gardenHire[z]
    }
  } else {
    for (const [j, [, limit, cost]] of upgrades[z].entries()) {
      if (!openPad(z, j)) continue
      if (isHire(z, j)) {
        if (staff) {
          wages += cost
          f.upgrades[j] = 1
        }
      } else if (max) f.upgrades[j] = limit
    }
    if (z === 7 && max) f.site = 63
    if (z === 8 && staff) f.flags = 17
  }
  f.handTimes = [0, 0]
  const general = staff && helperSlot[z] >= 0
  if (general) f.assistant = { at: start / 1000, stock: Array(12).fill(0) }
  f.until = Array(Math.max(6, upgrades[z].length)).fill(end / 1000)
  db = JSON.stringify(p)
  const g = localFarm(store)
  let s = g.state,
    at = start,
    breakEven
  function update(op, a) {
    if (at >= end) return
    s = g.update(s.rev, op, a)
    if (wages && !breakEven && s.coins >= wages) breakEven = Math.ceil((at - start) / 1000)
  }
  const clock = mock.method(Date, 'now', () => at)
  if (staff) {
    const grain = []
    const send = (h, zone, op) => update(16, { zone, op, at, x: h.x, z: h.z })
    const worker = assistant()
    const h = farmhand(s),
      pair = [penHand(0), penHand(1)]
    for (let frame = 1; frame < shiftSeconds * fps; frame++) {
      at = start + Math.round((frame * 1000) / fps)
      if (z < 2) {
        const plot = stepHand(h, dt, orderSize(s.sales) - s.received, (j) => s.ready[j] <= at)
        if (plot === undefined || (plot === 20 && s.throwAt > at)) continue
        update(1, [{ type: 'hand', zone: z, x: h.x, z: h.z, at, plot }])
        handAction(h, plot)
      } else if (general) {
        if (detour(worker, z, s.fields, dt, null, send)) continue
        const a = stepAssistant(worker, s, z, dt, at)
        if (a) {
          update(11, a)
          worker.wait = 0.52
        }
      } else if (z === 8) {
        grainShift(grain, s, dt, null, send)
      } else
        for (const w of pair) {
          if (detour(w, z, s.fields, dt, null, send)) continue
          const a = stepPenHand(w, s, z, dt, at)
          if (a) {
            update(11, a)
            w.wait = 0.52
          }
        }
    }
    clock.mock.restore()
    return { gross: s.coins, wages, net: s.coins - wages, breakEven }
  }
  // One farmer, 4.5 tiles/s, 0.45s per station interaction, no network latency.
  // Use the pen visibility graph and harvest one point of contact at a time.
  let pos = { x: 0, z: 0.81 },
    nextSale = 0
  function distance(q) {
    return Math.hypot(pos.x - q.x, pos.z - q.z)
  }
  function nearest(points, ready) {
    return points
      .map((q, j) => ({ q, j }))
      .filter(({ j }) => ready(j))
      .sort((a, b) => distance(a.q) - distance(b.q))[0]
  }
  function walk(q, delay = 450) {
    let waypoint = penRoute(pos, { ...q }, penObstacles(z, s))
    while (waypoint) {
      at += Math.ceil((distance(waypoint) * 1000) / 4.5)
      pos = waypoint
      waypoint = waypoint.next
    }
    at += delay
  }
  function work(op, arg, q) {
    walk(q)
    if (op === 7) at = Math.max(at, nextSale)
    const old = s.sales
    update(10, { op, arg, x: pos.x, z: pos.z, at })
    if (s.sales > old) nextSale = at + queueDelay * 1000
  }
  while (at < end) {
    const t = Math.floor(at / 1000)
    if (z < 2) {
      const crop = nearest(plots, (j) => s.ready[j] <= at)
      if (crop && s.inventory < capacity(s)) {
        walk(crop.q, 135)
        update(1, [{ type: 'pick', plot: crop.j, x: pos.x, z: pos.z, at }])
      } else if (s.inventory) {
        walk(sale)
        while (s.inventory && at < end) {
          at = Math.max(s.throwAt, at + 150)
          update(1, [{ type: 'give', ...sale, at }])
        }
      } else at = Math.min(...s.ready)
      continue
    }
    if (imports(z).some((id) => s.depot.stock[id] && s.stock[id] < 4)) {
      const q = sitesAt(z)[1]
      walk(q)
      update(16, { zone: z, op: 1, x: q.x, z: q.z, at })
      continue
    }
    if (z < 4) {
      const r = penAt(s, t, z),
        crop = nearest(penPlots(s, z), (j) => !(r.cut & (1 << j)))
      if (s.stock[z] >= 12 || (s.stock[z] && distance(sale) < 0.1)) work(7, 0, sale)
      else if (r.feed <= 3 && s.stock[0] < Math.min(14, capacity(s)) && crop) work(0, 0, crop.q)
      else if (r.feed <= 3 && s.stock[0]) work(1, 0, feeder)
      else if (r.stored && (r.full || r.stored >= 12 || !r.feed)) work(13, 0, basket)
      else if (r.eggs && (r.full || !r.feed || s.stock[z])) {
        const nest = nearest(nests, (j) => r.eggs & (1 << j))
        work(12, nest.j, nest.q)
      } else if (s.stock[z]) work(7, 0, sale)
      else at += 250
      continue
    }
    if (z === 4) {
      const r = millAt(s, t)
      if (s.stock[4]) work(7, 0, sale)
      else if (r.load || r.ready >= 4 || (r.ready && !r.batch)) work(2, 0, station(z, 2))
      else at += 250
      continue
    }
    const k = z === 9 ? s.sales % 4 : 0
    const j = jobsFor(z, s, t, k).next
    if (!j || j.disabled) {
      at += 250
      continue
    }
    if (j.op === 0 || j.op === 6) {
      const crop = nearest(plots, (n) => cropAt(z, n) === j.product && plotEnd(s, n) <= t)
      if (!crop) {
        at += 250
        continue
      }
      work(j.op, 0, crop.q)
    } else work(j.op, j.arg, jobPoint(z, s, j, t))
  }
  clock.mock.restore()
  return Math.round((s.coins * 60) / shiftSeconds)
}
console.table(
  route.map((i) => {
    const farm = farms[i]
    const base = run(i, false, false),
      max = run(i, true, false)
    const crew = run(i, false, true)
    return {
      farm,
      land: landCost(i),
      base,
      max,
      ...crew,
      ...(imports(i).length && {
        emptyGross: run(i, false, true, 0, false).gross,
        starterGross: run(i, false, true, 0).gross,
      }),
      ...(crew && i >= 2 && i <= 3 ? { maxNet: run(i, true, true).net } : {}),
    }
  }),
)
