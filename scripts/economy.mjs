// Reproducible baseline, not a forecast of player behaviour. Run with node scripts/economy.mjs.
import assert from 'node:assert/strict'
import { simulate } from './crew.mjs'
import { couriers, imports, sitesAt, storageLimits } from '../src/supply.js'
import { route, landCost } from '../src/estate.js'
import { mock } from 'node:test'
import { capacity } from '../src/backpack.js'
import { localFarm } from '../src/local-farm.js'
import { penAt, penPlots, feeder, basket, nests } from '../src/coop.js'
import { penRoute, penObstacles } from '../src/pen-fences.js'
import { queueDelay } from '../src/market.js'
import { openPad, upgrades, farms, jobsFor, jobPoint } from '../src/chapter.js'
import { plots, cropAt, plotEnd, station } from '../src/work-sites.js'
import { sale } from '../src/rules.js'
import { millAt } from '../src/mill.js'
import { bag, isHire, shiftSeconds } from '../src/economy.js'
const start = 1e6,
  end = start + shiftSeconds * 1000
function manual(z, max) {
  let db = null
  const store = { getItem: () => db, setItem: (_, v) => (db = v) }
  localFarm(store)
  const p = JSON.parse(db)
  p.fields[0].inventory = 0
  p.frontier = 9
  p.active = z
  p.fields[0].bag = max ? bag.length : 0
  const f = p.fields[z]
  f.depot.level = storageLimits.length - 1
  for (const id of imports(z)) f.depot.stock[id] = storageLimits.at(-1)
  if (z < 2) f.ready.fill(0)
  if (max) {
    for (const [j, [, cap]] of upgrades[z].entries()) if (openPad(z, j) && !isHire(z, j)) f.upgrades[j] = cap
    if (z === 7) f.site = 63
  }
  db = JSON.stringify(p)
  const g = localFarm(store)
  let s = g.state,
    at = start
  function update(op, a) {
    if (at >= end) return
    s = g.update(s.rev, op, a)
  }
  const clock = mock.method(Date, 'now', () => at)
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
// Keep the isolated, pre-stocked benchmark for comparing processing speed.
function isolated(i) {
  const run = (level, stocked = true, max = false) => simulate([i], { carts: 0, level, stocked, max })
  const highest = storageLimits.length - 1
  const { rows, gross, wages, net } = run(highest)
  return {
    farm: farms[i],
    land: landCost(i),
    base: manual(i, false),
    max: manual(i, true),
    gross,
    wages,
    net,
    breakEven: rows[i].breakEven,
    ...(imports(i).length && { emptyGross: run(0, false).gross, starterGross: run(0).gross }),
    ...((i === 2 || i === 3) && { maxNet: run(highest, true, true).net }),
  }
}

function benchmark(zones, carts) {
  const { rows, gross, wages, freight, net, share } = simulate(zones, { carts })
  const single = zones.length === 1
  const local = single ? rows[zones[0]].wages : wages
  const farm = single ? farms[zones[0]] : 'All farms'
  assert.equal(
    Object.values(rows).reduce((sum, r) => sum + r.gross, 0),
    gross,
  )
  if (process.argv.includes('--check')) {
    assert.ok(share >= 0.4 && share <= 0.5, farm + ' wage share ' + share)
    for (const [i, row] of Object.entries(rows)) {
      for (const id of imports(Number(i))) assert.ok(row.delivered[id] > 0, farm + ' missing input ' + id)
    }
  }
  return {
    farm,
    gross,
    local,
    suppliers: wages - local,
    freight,
    payroll: wages + freight,
    net,
    share: (100 * share).toFixed(1) + '%',
  }
}

const extra = process.argv.find((arg) => arg.startsWith('--extra='))
if (process.argv.includes('--isolated')) console.table(route.map(isolated))
else if (extra) {
  const doubled = extra.slice('--extra='.length).split(',').map(Number)
  assert.ok(
    doubled.every((i) => couriers.includes(i)),
    'Expected receiving zones ' + couriers.join(', '),
  )
  console.log('Second transporter at', doubled.map((i) => farms[i]).join(', '))
  console.table([benchmark(route, doubled)])
} else {
  for (const carts of [1, 2]) {
    console.log('Ten minutes from empty stores. Transporters per receiving zone:', carts)
    const result = route.map((i) => benchmark([i], carts)).concat(benchmark(route, carts))
    console.table(result)
  }
}
