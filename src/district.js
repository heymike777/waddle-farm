import { shopper } from './shoppers.js'
import { beaver, workCap } from './beaver.js'
import * as T from 'three'
import { barn, windmill, fence, tree, flower, garden, stall, counter, shore, lily, clump } from './farm.js'
import { group, bake, ball, box, cyl, ring, shade, PI } from './toys.js'
import { carrot, potato, customers } from './animals.js'
import { colors, landscape } from './chapter-art.js'
import { market } from './market.js'
import { pads } from './estate.js'

function platform(parent, point, id) {
  const g = group(parent, point.x, 0, point.z)
  shade(g, 0, 0, 2.4, 1.9)
  cyl(g, 0x905027, 0, 0.06, 0, 0.88, 0.13)
  cyl(g, 0xffdf8c, 0, 0.14, 0, 0.84, 0.08)
  cyl(g, id ? 0x76ad39 : 0x28a6ac, 0, 0.19, 0, 0.76, 0.04)
  ring(g, 0xfffbde, 0, 0.22, 0, 0.71, 0.027)
  const item = group(g, 0, 0.41, -0.09)
  if (id) {
    const cap = workCap(item)
    cap.scale.setScalar(1.12)
    cap.rotation.x = -0.24
  } else {
    ring(item, 0x723619, 0, 0.51, 0, 0.144, 0.039).rotation.x = 0
    box(item, 0x713421, 0, 0.18, 0, 0.79, 0.8, 0.45, 0.18)
    box(item, 0xf57529, 0, 0.2, 0.04, 0.75, 0.77, 0.47, 0.16)
    box(item, 0xffaf39, 0, 0.07, 0.29, 0.61, 0.35, 0.17, 0.07)
    box(item, 0xffeb9c, 0, 0.21, 0.39, 0.115, 0.15, 0.09)
  }
  return { g, item }
}

// Batch scenery once per visible strip. Animated models stay in local coordinates.
export function district(i, field) {
  const scene = new T.Group(),
    world = new T.Group(),
    actors = new T.Group()
  const autumn = [1, 4, 8].includes(i)
  let sails
  if (autumn) sails = windmill(world, -3.32, -10.07, actors)
  else {
    const home = group(world)
    barn(home, -3.32, -10.07)
    if (i > 1)
      home.traverse((o) => {
        if ([0xe83e30, 0xf73a28, 0xcf2e27, 0xae2622, 0xb11f22].includes(o.tint?.getHex()))
          o.tint.setHex(colors[i])
      })
  }
  if (i === 0) {
    for (let n = -24; n < 16; n++) {
      const z = 0.69 * n
      ball(
        world,
        [0x8f8582, 0xacabaa, 0xbab4ac][(n + 24) % 3],
        shore(z) - 0.07,
        0.05,
        z,
        0.74 + 0.21 * Math.sin(n),
        0.49,
        0.87,
      )
    }
    for (const [x, z, r, a] of [
      [2.93, -8.948, 0.39, 1.37],
      [3.57, -8.34, 0.32, -0.6],
      [5.06, -6.27, 0.33, -2.4],
      [5.79, -7.11, 0.38, -1.23],
      [7.12, -4.057, 0.36, 1.46],
    ])
      lily(world, x, z, r, a)
  }
  for (const [x, z] of [
    [-4.9, 4.68],
    [-5.23, i === 3 ? -5.7 : -4.48],
    [0.61, -8.68],
    [4.83, 5.3],
  ])
    clump(world, x, z, 0.83)
  const plots = garden(world)
  stall(world, i === 1, colors[i] || undefined)
  if (i < 2) {
    const table = group(world, counter.x, 0, counter.z)
    table.rotation.y = counter.angle
    const veg = i ? potato : carrot
    cyl(table, 0x844216, 0, 3.04, 0.86, 0.59, 0.14).rotation.x = PI / 2
    cyl(table, i ? 0xab61ee : 0x85c732, 0, 3.04, 0.95, 0.53, 0.1).rotation.x = PI / 2
    const emblem = veg(table)
    emblem.position.set(0, 3, 1.09)
    emblem.rotation.z = -0.52
    for (const d of [-1, 1])
      for (let n = 0; n < 3; n++) {
        const o = veg(table)
        o.position.set(d * (0.58 + 0.29 * n), 1.27, 0.42)
        o.scale.setScalar(0.62)
        o.rotation.z = d * (0.1 + n * 0.16)
      }
  }
  fence(world, -0.04, -9.037, 4.64, -4.53, 4)
  fence(world, -6, 5.75, -1.2, 8.52, 5)
  fence(world, 4.33, 6.55, 6, 5.75, 2)
  // Keep the entire canopy clear of both animal pads at the lowest camera pitch.
  const pen = i === 2 || i === 3
  for (const [x, z, r] of [
    [0.67, -9.41, 0.815],
    pen ? [-5.65, 10.6, 0.86] : [-5.65, 7.84, 1.18],
    [4.54, -3.59, 1.02],
    pen ? [-3.24, 11.1, 0.76] : [-4.8, 4.95, 0.87],
    [2.65, -13, 1.3],
    [-1.2, -14, 1.2],
    [1, 15, 1.5],
    [-5.1, 13, 1.3],
  ])
    tree(world, x, z, r, autumn)
  for (const [x, z] of [
    [-0.66, -8.112],
    [2.5, -5.11],
    [-3.44, -2.4],
    [-3.62, 3.21],
    [-4.9, 1.935],
    [-5.4, -2.21],
    [0.12, 7.22],
    [4.3, 6.22],
    [1.6, -7.3],
  ])
    flower(world, x, z, 1.13)
  for (let n = 0; n < 140; n++) {
    const x = 5.9 * Math.sin(n * 57),
      z = 9 * Math.cos(n * 16)
    if (Math.abs(x) < 3 || Math.abs(z) < 1.9 || (x > 0 && z > 1) || (x < 0 && z < -3)) continue
    for (let d = -1; d <= 1; d++)
      ball(world, 0x92bd29, x + d * 0.07, 0.06, z, 0.08, 0.16 + 0.09 * Math.sin(n), 0.07).rotation.z =
        -d * 0.55
  }
  const chapter = i >= 2 ? landscape(actors, i, plots) : null
  const line = market(customers.length, field?.sales, field?.received, i === 1)
  const shoppers = line.customers.map(({ id }) => shopper(actors, id, i))
  const platforms = i < 2 ? pads.map((p, j) => platform(actors, p, j)) : []
  const pickup = i < 2 ? (i ? potato : carrot)(actors) : null
  if (pickup) pickup.position.y = -60
  const helper = i < 2 ? beaver(actors, i, i === 1) : null
  if (i < 2)
    plots.forEach((p, j) => {
      p.model = (i ? potato : carrot)(actors)
      p.model.position.set(p.x, 0.554, p.z)
      p.model.rotation.set(0.16 * Math.sin(j), j * 0.54, 0.21 * Math.cos(j))
    })
  bake(world, scene)
  const sync = bake(actors, scene, true)
  return { scene, plots, line, chapter, shoppers, platforms, helper, pickup, sails, sync }
}
