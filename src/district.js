import { south, bankFence } from './roads.js'
import { eggOrder, eggsDue } from './coop.js'
import { depotArt } from './depot.js'
import { shopper } from './shoppers.js'
import { beaver, workCap } from './beaver.js'
import * as T from 'three'
import { barn, windmill, fence, marketFence, tree, flower, garden, stall, counter, lily, clump } from './farm.js'
import { group, bake, ball, cyl, ring, shade, PI } from './toys.js'
import { carrot, potato, customers } from './animals.js'
import { colors, landscape } from './chapter-art.js'
import { market } from './market.js'
import { shore, span } from './grounds.js'
import { pads } from './estate.js'

function hirePlatform(parent, point) {
  const g = group(parent, point.x, 0, point.z)
  shade(g, 0, 0, 2.4, 1.9)
  cyl(g, 0x905027, 0, 0.06, 0, 0.88, 0.13)
  cyl(g, 0xffdf8c, 0, 0.14, 0, 0.84, 0.08)
  cyl(g, 0x76ad39, 0, 0.19, 0, 0.76, 0.04)
  ring(g, 0xfffbde, 0, 0.22, 0, 0.71, 0.027)
  const item = group(g, 0, 0.41, -0.09)
  const cap = workCap(item)
  cap.scale.setScalar(1.12)
  cap.rotation.x = -0.24
  return { g, item }
}

export function districtMarket(i, field) {
  const received = i === 2 && field?.delivered ? eggOrder(field) - eggsDue(field) : field?.received
  return market(customers.length, field?.sales, received, i === 1)
}

// Batch scenery once per visible strip. Animated models stay in local coordinates.
export function district(i, field) {
  const scene = new T.Group(),
    world = new T.Group(),
    actors = new T.Group()
  const autumn = [1, 4, 8].includes(i)
  let sails
  if (!south(i) && autumn) sails = windmill(world, -3.32, -11.48, actors)
  else if (!south(i)) {
    const home = group(world)
    barn(home, -3.32, -11.48)
    if (i > 1)
      home.traverse((o) => {
        if ([0xe83e30, 0xf73a28, 0xcf2e27, 0xae2622, 0xb11f22].includes(o.tint?.getHex()))
          o.tint.setHex(colors[i])
      })
  }
  if (i === 0) {
    for (let n = -24; n < 16; n++) {
      const z = 0.69 * n
      if (field && Math.abs(z - 0.34) < 1.65) continue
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
    [-6.94, 5.3],
    [-7.27, i === 3 ? -5.7 : -4.48],
    [0.61, south(i) ? -bankFence + 0.24 : -9.38],
    [5.33, 5.37],
  ])
    clump(world, x, z, 0.83)
  const plots = [0, 1, 3, 7, 8].includes(i) ? garden(world) : []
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
  // One fence per shared boundary, with an opening onto the connecting lane.
  const edge = span / 2
  if (i === 0) fence(world, 0.97, -9.7, 4.35, -4.36, 5)
  else if (south(i)) fence(world, -0.04, -bankFence, 6.85, -bankFence + 0.08, 5)
  else fence(world, -0.04, -9.82, 6.85, -9.35, 5)
  fence(world, -edge, -8.35, -edge, -3.84, 3)
  fence(world, -edge, 3.18, -edge, 7.66, 3)
  if (south(i)) fence(world, -4.65, 8.86, -1.72, 9.02, 3)
  else fence(world, -4.65, bankFence - 0.08, -1.72, bankFence, 3)
  marketFence(world)
  for (const [x, z, r] of [
    [0.56, -10.46, 0.84],
    [-edge, -7.52, 0.92],
    south(i) ? [-edge, 7.98, 0.88] : [-edge + 0.18, 7.98, 0.62],
    i === 0 ? [4.96, -3.48, 0.84] : [5.66, -10.39, 1.08],

    ...(i ? [[2.65, -13, 1.3]] : []),
    [-2.08, -14, 1.2],
  ])
    if (!south(i) || z > -9) tree(world, x, z, r, autumn)
  for (const [x, z] of [
    [-0.66, -8.112],
    [2.5, -5.11],
    [-3.44, -2.4],
    [-3.62, 3.21],
    [-6.49, 2.64],
    [-6.01, -2.76],
    [-6.51, -3.08],
    [-5.48, 7.16],
    [-5.92, 7.57],
    [-2.7, 8.42],
    ...(i
      ? [
          [5.82, -5.9],
          [6.24, -6.33],
          [5.4, -2.12],
        ]
      : []),
    [0.12, 6.51],
    [4.3, 5.7],
    [1.6, -7.3],
  ])
    flower(world, x, z, 1.13)
  for (let n = 0; n < 140; n++) {
    const x = (edge - 0.5) * Math.sin(n * 57),
      z = 9 * Math.cos(n * 16)
    if (
      Math.abs(x) < 3 ||
      (south(i) ? -z : z) > bankFence ||
      Math.abs(z) < 1.9 ||
      (x > 0 && z > 1) ||
      (x < 0 && x > -5 && z < -3) ||
      (!i && x > shore(z) - 0.5)
    )
      continue
    for (let d = -1; d <= 1; d++)
      ball(world, 0x92bd29, x + d * 0.07, 0.06, z, 0.08, 0.16 + 0.09 * Math.sin(n), 0.07).rotation.z =
        -d * 0.55
  }
  const chapter = i >= 2 ? landscape(actors, i, plots) : null
  const line = districtMarket(i, field)
  const shoppers = line.customers.map(({ id }) => shopper(actors, id, i))
  const hire = i < 2 ? hirePlatform(actors, pads[1]) : null
  const pickup = i < 2 ? (i ? potato : carrot)(actors) : null
  if (pickup) pickup.position.y = -60
  const helper = i < 2 ? beaver(actors, i, i === 1) : null
  if (i < 2)
    plots.forEach((p, j) => {
      p.model = (i ? potato : carrot)(actors)
      p.model.position.set(p.x, 0.554, p.z)
      p.model.rotation.set(0.16 * Math.sin(j), j * 0.54, 0.21 * Math.cos(j))
    })
  const depot = field?.depot && depotArt(world, actors, i)
  const scenery = bake(world, scene, false, true)
  const moving = bake(actors, scene, true, true)
  function sync(view, defer) {
    scenery(view)
    moving(view, defer)
  }
  return { depot, scene, plots, line, chapter, shoppers, hire, helper, pickup, sails, sync }
}
