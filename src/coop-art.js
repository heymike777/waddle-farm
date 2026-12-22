import { group, ball, box, cyl, ring, line, shade, PI } from './toys.js'
import { Vector3 } from 'three'
import { throwDuration } from './market.js'
import { beaver } from './beaver.js'
import { yarn } from './animals.js'
import { counter } from './farm.js'
import {
  penAt,
  eggOrder,
  eggsDue,
  basket,
  feeder,
  nests,
  pastureRows,
  flockSize,
  storageLevel,
  nestCount,
  hasBasket,
} from './coop.js'

export const henPace = 0.5

// Stagger the rows so a grazing sheep reaches into a gap in the next row.
// Each patch has a fixed ground position and a heading in radians.
const sheepPatches = [
  [-2.61, -0.76, -0.24],
  [-0.34, 0.47, 0.03],
  [-1.13, 1.74, 0.38],
  [0.46, -0.83, 0.32],
  [-1.86, 0.47, -0.07],
  [-2.67, 1.61, 0.85],
  [-1.1, -0.76, -0.02],
  [0.48, 1.76, -0.24],
]

export function grazingPatch(parent, x, z, angle) {
  const patch = group(parent, x, 0, z)
  patch.rotation.y = angle
  for (const side of [-1, 1]) {
    const grass = group(patch, side * 0.23, 0, 1)
    for (const blade of [-1, 0, 1])
      ball(grass, blade ? 0x57ad25 : 0xa2df36, blade * 0.064, 0.087, 0, 0.09, 0.23, 0.085).rotation.z =
        -blade * 0.55
  }
  return patch
}

function egg(parent, x, y, z, size = 1) {
  const o = group(parent, x, y, z)
  ball(o, 0xfffcf2, 0, 0, 0, 0.41, 0.51, 0.41)
  ball(o, 0xfffcf2, 0, 0.098, 0, 0.361, 0.375, 0.361)
  o.scale.setScalar(size)
  return o
}

export function carton(parent) {
  const base = group(parent)
  box(base, 0x3784a4, 0, -0.1, 0, 1.31, 0.19, 0.86, 0.08)
  box(base, 0x97e9f2, 0, 0, 0, 1.37, 0.11, 0.91, 0.05)
  const eggs = []
  for (let n = 0; n < 6; n++) {
    const x = ((n % 3) - 1) * 0.43,
      z = n < 3 ? -0.205 : 0.205
    cyl(base, 0x4998ac, x, 0.061, z, 0.192, 0.016)
    eggs.push(egg(base, x, 0.205, z, 0.86))
  }
  return {
    base,
    eggs,
    fill(n) {
      eggs.forEach((o, j) => o.scale.setScalar(j < n ? 0.86 : 0.001))
    },
  }
}

// Sales are already confirmed. Only the visual basket changes on impact.
// Keep the flights in coop coordinates so a crossing cannot move their target.
export function eggSales(root, workerBasket) {
  const shells = Array.from({ length: 4 }, () => egg(root, 0, -60, 0))
  const target = new Vector3()
  let flights = []
  return {
    get busy() {
      return flights.length > 0
    },
    send(now, queue, shoppers, before, after, sourceAt = () => workerBasket) {
      const complete = after.sales > before.sales
      const count = eggsDue(before) - (complete ? 0 : eggsDue(after))
      const filled = eggOrder(before) - eggsDue(before)
      queue.front().received = filled
      flights = queue.confirmedBatch(now, count, complete).map(({ customer, start }, j) => {
        const from = sourceAt(j).getWorldPosition(new Vector3())
        const slot = shoppers[customer.id].slots[filled + j]
        return { customer, start, from, slot, shell: shells[j] }
      })
    },
    update(now) {
      for (const f of flights) {
        if (now < f.start || f.landed) continue
        const t = (now - f.start) / throwDuration
        const o = f.shell
        if (t >= 1) {
          o.position.y = -60
          f.customer.received++
          f.landed = true
          continue
        }
        f.slot.getWorldPosition(target)
        const arc = Math.sin(PI * t)
        o.position.copy(f.from).lerp(target, t)
        o.position.y += 1.22 * arc
        o.position.x += 0.48 * arc
        o.rotation.z = 0.38 * arc
        o.scale.setScalar(0.9 - 0.23 * t + 0.22 * arc)
      }
      if (flights.length && flights.at(-1).landed) flights = []
    },
  }
}

// A tied sheaf keeps the green stem visible above the trough lip.
function sheaf(parent, grain, sheep) {
  const bundle = group(parent)
  const ears = grain(bundle, sheep)
  ears.position.y = 0.26
  for (const d of [-1, 0, 1]) {
    const stem = cyl(bundle, 0x589425, d * 0.063, 0.18, 0, 0.038, 0.7)
    stem.rotation.z = -d * 0.23
    if (d) ball(bundle, 0x89c82d, d * 0.165, 0.3, 0.045, 0.125, 0.55, 0.087).rotation.z = -d * 0.64
  }
  ring(bundle, 0xd4671b, 0, 0.13, 0, 0.123, 0.037)
  return bundle
}

function tuft(parent, j) {
  const base = group(parent)
  for (let n = 0; n < 9; n++) {
    const a = n * 2.4 + j
    const blade = group(base)
    blade.rotation.y = a
    const length = 0.56 + 0.18 * Math.cos(a * 3.2)
    const leaf = ball(blade, [0x45b237, 0xb3df28, 0x6dcc25][n % 3], 0, length * 0.42, 0.16, 0.13, length, 0.1)
    leaf.rotation.x = 0.18 + (0.58 * (n % 4)) / 3
  }
  return base
}

export function woolBundle(parent) {
  const base = group(parent)
  const balls = [-1, 0, 1].map((d) => yarn(base, 0.44 * d, 0, 0))
  return {
    base,
    fill(n) {
      balls.forEach((o, j) => {
        o.scale.setScalar(j < n ? 1 : 0.001)
        o.position.x = 0.44 * (j - (Math.min(n, 3) - 1) / 2)
      })
    },
  }
}

function woolShelves(g) {
  const root = group(g, basket.x, 0, basket.z)
  shade(root, 0, 0, 2.7, 1.94)
  const rows = Array.from({ length: 3 }, (_, j) => {
    const row = group(root, 0, 0.08 + j * 0.49, 0.28 - j * 0.28)
    box(row, 0xe29243, 0, 0, 0, 2.15, 0.14, 0.92)
    box(row, 0xffc362, 0, 0.08, 0.43, 2.18, 0.11, 0.1)
    for (const d of [-1, 1]) {
      box(row, 0x98501e, d, 0.2, 0, 0.13, 0.53, 0.92)
      ball(row, 0xffcf41, d, 0.23, 0.47, 0.09)
    }
    const balls = Array.from({ length: 4 }, (_, k) => yarn(row, (k - 1.5) * 0.46, 0.29, 0.19))
    return (level, count) => {
      row.position.y = j === 0 || level ? 0.08 + j * 0.49 : -60
      balls.forEach((b, k) => b.scale.setScalar(count > 16 * j + 4 * k ? 0.92 : 0.001))
    }
  })
  return (level, count) => {
    root.position.y = level === 2 ? -60 : 0
    rows.forEach((update) => update(level, count))
  }
}

export function produceBasket(g, sheep, point = basket) {
  const base = group(g, point.x, 0, point.z)
  shade(base, 0, 0, 2.82, 1.94)
  const weave = group(base)
  weave.scale.z = 0.72
  cyl(weave, 0x884022, 0, 0.35, 0, 0.78, 0.59, 1.23)
  for (let j = 0; j < 5; j++)
    ring(weave, j % 2 ? 0xca6e26 : 0xe89939, 0, 0.12 + j * 0.119, 0, 0.8 + j * 0.039, 0.067)
  for (let j = 0; j < 18; j++) {
    const a = (j * PI) / 9
    const rib = group(weave)
    rib.rotation.y = a
    cyl(rib, 0xffc15d, 0, 0.36, 0.908, 0.043, 0.6).rotation.x = 0.3
  }
  ring(weave, 0xffc86b, 0, 0.666, 0, 0.98, 0.087)
  cyl(weave, 0xc07b2d, 0, 0.634, 0, 0.92, 0.036)
  for (const d of [-1, 1]) {
    line(
      base,
      0x9d5428,
      [
        [d * 0.88, 0.6, -0.23],
        [d * 1.14, 0.88, 0],
        [d * 0.88, 0.6, 0.23],
      ],
      0.064,
    )
    box(base, 0x52bad1, d * 0.81, 0.6, 0.36, 0.19, 0.25, 0.12).rotation.z = d * 0.32
  }
  const pile = [[0, 0, 0]]
  for (const [n, r, y] of [
    [8, 0.65, 0],
    [5, 0.39, 0.31],
    [1, 0, 0.56],
  ])
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * PI) / n + y
      pile.push([r * Math.cos(a), y, 0.73 * r * Math.sin(a)])
    }
  const goods = pile.map(([x, y, z], i) => {
    const o = (sheep ? yarn : egg)(base, x, 0.84 + y, z)
    o.rotation.z = 0.32 * Math.sin(i * 1.8)
    return o
  })
  let last = 0,
    bounce = -1
  return (count, t, visible) => {
    base.position.y = visible ? 0 : -60
    if (count > last) bounce = t
    last = count
    const a = Math.min(1, (t - bounce) * 2.8)
    base.scale.y = 1 + 0.09 * Math.sin(2 * PI * a)
    goods.forEach((o, j) => o.scale.setScalar(j < count ? 1 : 0.001))
  }
}

export function feedTrough(g, grain, sheep, feeder) {
  const trough = group(g, feeder.x, 0, feeder.z)
  shade(trough, 0, 0, 2.34, 1.12)
  box(trough, 0x814121, 0, 0.19, 0, 1.64, 0.27, 0.69)
  for (const d of [-1, 1]) {
    box(trough, 0xcf7733, 0, 0.33, d * 0.348, 1.83, 0.39, 0.09)
    box(trough, 0xffc26a, 0, 0.53, d * 0.348, 1.9, 0.095, 0.146)
    box(trough, 0xe68b3b, d * 0.85, 0.32, 0, 0.122, 0.49, 0.75)
    for (const k of [-1, 1]) ball(trough, 0x91512d, 0.76 * k, 0.34, d * 0.39, 0.09)
  }
  const bundles = [0, -1, 1, -2, 2, 0, -1, 1, -2, 2].map((x, j) => {
    const o = sheaf(trough, grain, sheep)
    const back = j >= 5
    o.position.set(x * 0.283, back ? 0.64 : 0.49, back ? -0.18 : 0.14)
    o.rotation.set(back ? -0.32 : 0.28, 0.18 * Math.sin(j), -x * 0.18)
    return o
  })
  return bundles
}
export function nestBeds(g, nests) {
  return nests.map(({ x, z }, j) => {
    const nest = group(g, x, 0, z)
    shade(nest, 0, 0, 1.52, 1.36)
    cyl(nest, 0xba6227, 0, 0.065, 0, 0.44, 0.11)
    ring(nest, 0xe6942e, 0, 0.146, 0, 0.405, 0.074)
    for (let k = 0; k < 12; k++) {
      const a = (k * PI) / 6
      const straw = ball(
        nest,
        k % 2 ? 0xffd564 : 0xf4af36,
        Math.sin(a) * 0.393,
        0.17 + Math.sin(k * 3) * 0.027,
        Math.cos(a) * 0.393,
        0.42,
        0.103,
        0.114,
      )
      straw.rotation.y = a + 0.24
    }
    const o = egg(nest, 0, 0.41, 0)
    o.rotation.z = 0.19 * Math.sin(3 + j)
    return o
  })
}
export function penScene(root, plots, grain, critter, zone) {
  const sheep = zone === 3
  const pack = sheep ? woolBundle : carton
  const perLayer = sheep ? 3 : 6
  const g = group(root)
  const extensions = sheep
    ? pastureRows.map((row) => {
        const patch = group(g, -4.65, 0, row[0].z)
        box(patch, 0x854523, 0, 0.12, 0, 1.77, 0.24, 0.82, 0.08)
        box(patch, 0xace042, 0, 0.25, 0, 1.73, 0.1, 0.79, 0.04)
        for (const d of [-1, 1]) box(patch, 0xffbc53, d * 0.85, 0.21, 0, 0.1, 0.28, 0.82, 0.04)
        return patch
      })
    : []
  if (sheep) plots = plots.concat(...pastureRows)
  const plants = plots.map((p, j) => {
    const crop = sheep ? tuft(g, j) : grain(g, false)
    crop.position.set(p.x, j < 20 ? 0.66 : 0.28, p.z)
    crop.rotation.y = 0.45 * Math.sin(j)
    return crop
  })
  const keepers = [
    beaver(g, 4, false, (piece) => grain(piece, sheep).scale.setScalar(0.52)),
    beaver(g, 1, false, sheep ? 'wool' : 'egg'),
  ]
  for (const worker of keepers) worker.base.position.y = -60
  const sales = sheep ? null : eggSales(g, keepers[1].landing)
  const fillBasket = produceBasket(g, sheep)
  const shelves = sheep ? woolShelves(g) : null
  const bundles = feedTrough(g, grain, sheep, feeder)
  let arrival = -10,
    newRow = -10
  const animals = sheep
    ? sheepPatches.map((p, j) => {
        const patch = grazingPatch(g, ...p)
        const animal = critter(patch, zone)
        const pace = 1.06 + 0.1 * Math.sin(j * 2.4)
        return {
          base: patch,
          animate(t, jump) {
            animal.base.position.y = jump
            animal.pose(t * pace + j * 5.37)
          },
        }
      })
    : Array.from({ length: 5 }, () => critter(g, zone))
  const beds = sheep ? [] : nestBeds(g, nests)
  const stall = group(g, counter.x, 0, counter.z)
  stall.rotation.y = counter.angle
  for (const d of [-1, 1]) {
    const tray = pack(stall)
    tray.base.position.set(d * 0.89, sheep ? 1.39 : 1.28, 0.41)
    tray.base.scale.setScalar(0.73)
  }
  // A product emblem above the striped awning, visible even with customers in front.
  cyl(stall, 0x864518, 0, 3.04, 0.86, 0.57, 0.14).rotation.x = PI / 2
  cyl(stall, 0x4bbcd7, 0, 3.04, 0.95, 0.51, 0.1).rotation.x = PI / 2
  if (sheep) yarn(stall, 0, 3.06, 1.05, 1.64)
  else egg(stall, 0, 3.06, 1.05, 1.38)
  const clippings = sheep
    ? Array.from({ length: 24 }, (_, j) => ({
        blade: ball(g, j % 2 ? 0x88d417 : 0xd9f94b, 0, -60, 0, 0.07, 0.23, 0.055),
        start: -1,
      }))
    : []
  let clipped = 0
  // Reuse a small pool of moving goods for harvest, feed, pickups and sales.
  const movers = Array.from({ length: 12 }, () => {
    const holder = group(g, 0, -60, 0)
    return {
      holder,
      egg: egg(holder, 0, 0, 0),
      grain: sheaf(holder, grain, sheep),
      tray: pack(holder),
      start: -10,
    }
  })
  let idx = 0,
    lastEggs = 0,
    time = 0,
    bag,
    topSheaf,
    unloading
  const born = Array(6).fill(-10)
  function fly(item, from, to, delay = 0, count = 0) {
    const f = movers[idx++ % movers.length]
    f.grain.scale.setScalar(item === 'feed' ? 1.17 : item === 'grain' ? 0.9 : 0.001)
    f.egg.scale.setScalar(item === 'egg' ? 1 : 0.001)
    f.tray.base.scale.setScalar(item === 'tray' ? 0.88 : 0.001)
    f.tray.fill(count)
    Object.assign(f, { feeding: item === 'feed', from: { ...from }, to, start: time + delay })
  }
  return {
    g,
    eggSales: sales,
    drawStaff(pair, s, clock, bedHeight) {
      for (const [role, worker] of keepers.entries()) {
        const h = pair[role]
        if (!h) {
          worker.base.position.y = -60
          continue
        }
        const reach = Math.sin((PI * h.wait) / 0.52)
        const picking = h.op === 14 || h.op === 16
        worker.animate(clock, {
          ...h,
          pickup: picking ? reach : 0,
          throwing: picking ? 0 : reach,
          received: picking && h.wait > 0.18 ? 0 : s.jobs[role + 1],
        })
        worker.base.scale.setScalar(0.82)
        worker.base.position.y = bedHeight(h)
      }
    },
    changed(old, s, job) {
      if (job.op === 8 && job.arg === 0) arrival = time
      if (sheep && job.op === 8 && job.arg === 1) newRow = time
      if (!bag) return
      const worker = job.zone !== undefined
      const op = worker ? [0, 1, job.arg === 6 ? 13 : 12, 7][job.op - 14] : job.op
      const landing = worker ? { x: job.x, z: job.z, y: op === 0 ? 1.16 : 0.66 } : null
      if (op === 0) {
        const mask = s.extra & ~penAt(old, Math.floor((job.at ?? s.position.at) / 1000), zone).cut
        let n = 0
        for (const [j, p] of plots.entries()) {
          if (!(mask & (1 << j))) continue
          fly('grain', { x: p.x, y: 0.9, z: p.z }, landing, 0.04 * n++)
          if (sheep)
            for (let k = 0; k < 5; k++) {
              const f = clippings[clipped++ % clippings.length]
              f.start = time
              f.origin = p
              f.angle = j + k * 2.4
            }
        }
      }
      if (op === 1) {
        const amount = worker
          ? old.jobs[1] - s.jobs[1]
          : old.stock[0] + old.stock[1] - s.stock[0] - s.stock[1]
        const flights = Math.min(9, amount)
        unloading = { start: time, amount, flights }
        for (let j = 0; j < flights; j++) {
          const slot = bundles[(s.stalls[0] - amount + j) % bundles.length].position
          fly(
            'feed',
            landing || topSheaf || bag,
            { x: feeder.x + slot.x, y: slot.y, z: feeder.z + slot.z },
            j * 0.09,
          )
        }
      }
      if (op === 13) {
        const count = worker ? s.jobs[2] - old.jobs[2] : s.stock[zone] - old.stock[zone]
        for (let j = 0; j < Math.min(5, Math.ceil(count / perLayer)); j++)
          fly('tray', { ...basket, y: 1.04 }, landing, 0.09 * j, Math.min(perLayer, count - perLayer * j))
      }
      if (op === 12) fly('egg', { ...nests[job.arg], y: 0.4 }, landing)
      if (sheep && op === 7)
        fly(
          'tray',
          landing || bag,
          { x: 2.64, y: 1.55, z: 3.27 },
          0,
          worker ? old.jobs[2] - s.jobs[2] : old.stock[zone] - s.stock[zone],
        )
    },
    update(s, t, now) {
      time = t
      sales?.update(t)
      const { eggs, stored, cut, feed, next } = penAt(s, now, zone)
      const growth = Math.min(1, (t - newRow) * 1.6)
      const rowScale = (j) =>
        j >= s.upgrades[1] ? 0.001 : j === s.upgrades[1] - 1 ? growth + 0.32 * Math.sin(PI * growth) : 1
      extensions.forEach((patch, j) => patch.scale.setScalar(rowScale(j)))
      plants.forEach((o, j) => {
        if (sheep) o.scale.set(1.37, cut & (1 << j) ? 0.22 : 1.37, 1.37)
        else o.scale.setScalar(cut & (1 << j) ? 0.18 : 1.27)
        if (j >= 20) o.scale.multiplyScalar(rowScale(Math.floor((j - 20) / 2)))
        o.rotation.z = 0.14 * Math.sin(t * 2.7 + j)
      })
      for (const f of clippings) {
        const age = (t - f.start) / 0.38
        if (age >= 1) {
          f.blade.position.y = -60
          continue
        }
        const { origin, angle } = f
        f.blade.position.set(
          origin.x + Math.cos(angle) * age * 0.8,
          0.72 + age * (2.5 - 2.7 * age),
          origin.z + Math.sin(angle) * age * 0.8,
        )
        f.blade.rotation.z = angle + age * 7
      }
      fillBasket(stored, t, hasBasket(s, zone))
      shelves?.(storageLevel(s, zone), stored)
      let visible = feed
      if (unloading) {
        const { start, amount, flights } = unloading
        const landed = Math.max(0, 1 + Math.floor((t - start - 0.55) / 0.09))
        if (landed >= flights) unloading = null
        else visible -= amount - Math.floor((amount * landed) / flights)
      }
      bundles.forEach((o, j) => o.scale.setScalar(j < visible ? 0.91 + Math.min(50, visible) * 0.004 : 0.001))
      beds.forEach((o, j) => {
        const bit = 1 << j
        o.parent.position.y = j < nestCount(s) || eggs & bit ? 0 : -60
        if (eggs & bit && !(lastEggs & bit)) born[j] = t
        const age = Math.min(1, (t - born[j]) * 3.6)
        o.scale.setScalar(eggs & bit ? 1.26 * (age + 0.51 * Math.sin(PI * age)) : 0.001)
        o.position.y = 0.46 + 0.046 * Math.sin(t * 3 + j)
      })
      lastEggs = eggs
      const total = flockSize(s, zone)
      const walkTime = t * henPace
      animals.forEach((h, j) => {
        const age = j === total - 1 ? Math.min(1, (t - arrival) / 0.88) : 1
        const jump = Math.abs(Math.sin(age * PI * 2)) * (1 - age) * 0.95
        h.base.scale.setScalar(
          j < total ? (sheep ? 0.81 : 0.83) * Math.min(1, age * 4) * (1 + jump * 0.28) : 0.001,
        )
        if (j >= total) return
        if (sheep) {
          h.animate(t, jump)
          return
        }
        const feeding = !!next
        const phase = walkTime * 1.6 + j * 2.1
        h.base.position.set(-2.51 + j * 0.765 + 0.16 * Math.sin(phase), jump, -0.65 + 0.33 * Math.cos(phase))
        h.base.rotation.y = (feeding ? -2.68 : 0) + 0.4 * Math.cos(phase)
        h.pose(walkTime + 0.36 * j, feeding)
      })
    },
    clearFlights() {
      for (const f of movers) f.holder.position.y = -60
    },
    updateFlights(anchor, feed) {
      bag = anchor
      topSheaf = feed
      for (const f of movers) {
        const a = (time - f.start) / (f.feeding ? 0.55 : 0.42)
        if (a < 0 || a > 1) {
          f.holder.position.y = -60
          continue
        }
        const end = f.to || bag
        f.holder.position.copy(f.from).lerp(end, a)
        f.holder.position.y += Math.sin(a * PI) * (f.feeding ? 1.65 : 1.25)
        f.holder.rotation.z = f.feeding ? PI * 0.5 * (1 - a) : Math.sin(a * PI) * 0.34
        if (f.feeding) f.holder.position.x -= Math.sin(a * PI) * 1.04
      }
    },
  }
}
