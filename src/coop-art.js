import { group, ball, box, cyl, ring, shade, PI } from './toys.js'
import { counter, fence } from './farm.js'
import { coopAt, feeder, nests, harvestMask } from './coop.js'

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
    fill(n) {
      eggs.forEach((o, j) => o.scale.setScalar(j < n ? 0.86 : 0.001))
    },
  }
}

export function coopScene(root, plots, grain, critter) {
  const g = group(root)
  const plants = plots.map((p, j) => {
    const crop = grain(g, false)
    crop.position.set(p.x, 0.66, p.z)
    crop.rotation.y = 0.45 * Math.sin(j)
    return crop
  })
  fence(g, -3.47, -2.31, -3.47, 2.38, 4)
  fence(g, -3.47, 2.38, -1.7, 2.75, 2)
  fence(g, 1.24, -1.72, 1.24, 0.3, 2)
  const trough = group(g, feeder.x, 0, feeder.z)
  shade(trough, 0, 0, 2.34, 1.12)
  box(trough, 0x814121, 0, 0.19, 0, 1.64, 0.27, 0.69)
  for (const d of [-1, 1]) {
    box(trough, 0xcf7733, 0, 0.33, d * 0.348, 1.83, 0.39, 0.09)
    box(trough, 0xffc26a, 0, 0.53, d * 0.348, 1.9, 0.095, 0.146)
    box(trough, 0xe68b3b, d * 0.85, 0.32, 0, 0.122, 0.49, 0.75)
    for (const k of [-1, 1]) ball(trough, 0x91512d, 0.76 * k, 0.34, d * 0.39, 0.09)
  }
  const kernels = Array.from({ length: 18 }, (_, j) =>
    ball(
      trough,
      j % 2 ? 0xffdb62 : 0xffae24,
      ((j % 6) - 2.5) * 0.25,
      0.42 + 0.07 * Math.sin(j),
      (Math.floor(j / 6) - 1) * 0.19,
      0.32,
      0.19,
      0.27,
    ),
  )
  const hens = Array.from({ length: 5 }, () => critter(g, 2))
  const beds = nests.map(({ x, z }, j) => {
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
  const stall = group(g, counter.x, 0, counter.z)
  stall.rotation.y = counter.angle
  for (const d of [-1, 1]) {
    const tray = carton(stall)
    tray.base.position.set(d * 0.89, 1.28, 0.41)
    tray.base.scale.setScalar(0.73)
  }
  // An egg emblem above the striped awning, visible even with customers in front.
  cyl(stall, 0x864518, 0, 3.04, 0.86, 0.57, 0.14).rotation.x = PI / 2
  cyl(stall, 0x4bbcd7, 0, 3.04, 0.95, 0.51, 0.1).rotation.x = PI / 2
  egg(stall, 0, 3.06, 1.05, 1.38)
  const layers = Array.from({ length: 5 }, () => {
    const wheat = group(g)
    for (const d of [-1, 1]) {
      const o = grain(wheat, false)
      o.position.set(-0.49, d * 0.055, d * 0.136)
      o.rotation.z = -PI / 2
      o.scale.setScalar(1.48)
    }
    const tie = ring(wheat, 0xb06527, 0, 0, 0, 0.26, 0.06)
    tie.rotation.set(0, PI / 2, 0)
    return { tray: carton(g), wheat }
  })
  // Reuse a small pool of moving goods for harvest, feed, pickups and sales.
  const movers = Array.from({ length: 12 }, () => {
    const holder = group(g, 0, -60, 0)
    return {
      holder,
      egg: egg(holder, 0, 0, 0),
      grain: grain(holder, false),
      tray: carton(holder),
      start: -10,
    }
  })
  let idx = 0,
    lastEggs = 0,
    time = 0,
    bag,
    stock
  const born = Array(6).fill(-10)
  function fly(item, from, to, delay = 0, count = 0) {
    const f = movers[idx++ % movers.length]
    f.grain.scale.setScalar(item === 'grain' ? 0.9 : 0.001)
    f.egg.scale.setScalar(item === 'egg' ? 1 : 0.001)
    f.tray.base.scale.setScalar(item === 'tray' ? 0.88 : 0.001)
    f.tray.fill(count)
    Object.assign(f, { from: { ...from }, to, start: time + delay })
  }
  return {
    g,
    changed(old, s, job) {
      if (!bag) return
      if (job.op === 0) {
        const mask = harvestMask(s.position, coopAt(old, Math.floor(s.position.at / 1000)).cut)
        let n = 0
        for (const [j, p] of plots.entries())
          if (mask & (1 << j)) fly('grain', { x: p.x, y: 0.9, z: p.z }, null, 0.04 * n++)
      }
      if (job.op === 1)
        for (let j = 0; j < Math.min(8, old.stock[0] + old.stock[1] - s.stock[0] - s.stock[1]); j++)
          fly('grain', bag, { ...feeder, y: 0.45 }, j * 0.046)
      if (job.op === 12) fly('egg', { ...nests[job.arg], y: 0.4 }, null)
      if (job.op === 7) fly('tray', bag, { x: 2.64, y: 1.55, z: 3.27 }, 0, old.stock[2] - s.stock[2])
    },
    update(s, t, now) {
      stock = s.stock
      time = t
      const { eggs, cut, feed, next } = coopAt(s, now)
      plants.forEach((o, j) => {
        o.scale.setScalar(cut & (1 << j) ? 0.18 : 1.27)
        o.rotation.z = 0.14 * Math.sin(t * 2.7 + j)
      })
      kernels.forEach((o, j) => (o.position.y = j < feed ? 0.44 + 0.05 * Math.sin(j) : -60))
      beds.forEach((o, j) => {
        const bit = 1 << j
        if (eggs & bit && !(lastEggs & bit)) born[j] = t
        const age = Math.min(1, (t - born[j]) * 3.6)
        o.scale.setScalar(eggs & bit ? 1.26 * (age + 0.51 * Math.sin(PI * age)) : 0.001)
        o.position.y = 0.46 + 0.046 * Math.sin(t * 3 + j)
      })
      lastEggs = eggs
      hens.forEach((h, j) => {
        const feeding = !!next
        const phase = t * 1.6 + j * 2.1
        h.base.scale.setScalar(j < 2 + s.upgrades[0] ? 0.83 : 0.001)
        h.base.position.set(-2.51 + j * 0.765 + 0.16 * Math.sin(phase), 0, -0.65 + 0.33 * Math.cos(phase))
        h.base.rotation.y = (feeding ? -2.68 : 0) + 0.4 * Math.cos(phase)
        h.pose(t + 0.36 * j, feeding, false)
      })
    },
    clearStack() {
      for (const { tray, wheat } of layers) tray.base.position.y = wheat.position.y = -60
      for (const f of movers) f.holder.position.y = -60
    },
    stack(links) {
      bag = links[0].position
      const trays = Math.min(stock[0] || stock[1] ? 4 : 5, Math.ceil(stock[2] / 6))
      layers.forEach(({ tray, wheat }, j) => {
        const link = links[j]
        const item = j < trays ? tray.base : wheat
        tray.base.position.y = wheat.position.y = -60
        if (j >= trays + stock[0] + stock[1]) return
        item.position.copy(link.position)
        item.rotation.set(link.pitch, 0, link.tilt + (j >= trays ? 0.1 * Math.sin(j * 3.5) : 0))
        if (j < trays) tray.fill(stock[2] - 6 * j)
      })
      for (const f of movers) {
        const a = (time - f.start) / 0.42
        if (a < 0 || a > 1) {
          f.holder.position.y = -60
          continue
        }
        const end = f.to || bag
        f.holder.position.copy(f.from).lerp(end, a)
        f.holder.position.y += Math.sin(a * PI) * 1.25
        f.holder.rotation.z = Math.sin(a * PI) * 0.34
      }
    },
  }
}
