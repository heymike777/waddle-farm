import * as T from 'three'
import { box, ball, cyl, group, shade, bake, PI } from './toys.js'
import { potato, yarn } from './animals.js'
import { goods, grain } from './chapter-art.js'
import { hallPads, hallExit } from './warehouse.js'

const oak = 0xa65729,
  honey = 0xf3a744,
  cream = 0xffe6aa,
  pine = 0x116c61,
  teal = 0x19bda5
const sides = [-1, 1]
export function crate(g, x, y, z) {
  box(g, oak, x, y, z, 0.77, 0.53, 0.64, 0.06)
  for (let j = 0; j < 3; j++)
    box(g, j === 1 ? 0xe58131 : honey, x, y - 0.16 + j * 0.16, z + 0.32, 0.78, 0.139, 0.058)
  for (const side of sides) box(g, 0xb85719, x + 0.32 * side, y, z + 0.36, 0.09, 0.55, 0.055)
}
function lantern(g, x, y, z) {
  cyl(g, 0x704026, x, y, z, 0.2, 0.54)
  cyl(g, 0xffdb70, x, y, z, 0.21, 0.38)
  cyl(g, 0x96451a, x, y + 0.32, z, 0.27, 0.18, 0.4)
  ball(g, cream, x, y, z + 0.17, 0.21, 0.28, 0.1)
}
export function gateway(world, door) {
  const side = Math.sign(door.x)
  const g = group(world, door.x + (side > 0 ? 0 : -1.96), 0, door.z - (side > 0 ? 1.98 : 0.87))
  g.rotation.y = side > 0 ? 0 : 1.04
  g.scale.setScalar(0.87)
  shade(g, 0, 0, 4.7, 3.8)
  box(g, oak, 0, 1.12, 0, 3.16, 2.24, 2.26, 0.12)
  for (let i = -5; i <= 5; i++) box(g, i % 2 ? 0xe57d38 : 0xf58d3f, i * 0.279, 1.1, 0, 0.28, 2.1, 2.31)
  box(g, 0x41232b, 0, 0.92, 1.17, 1.55, 1.85, 0.1)
  for (const s of sides) {
    box(g, cream, s * 0.86, 0.96, 1.26, 0.16, 1.92, 0.17)
    box(g, cream, s * 1.48, 1.13, 0, 0.19, 2.2, 2.49)
    for (let i = 0; i < 8; i++)
      box(
        g,
        i % 2 ? pine : teal,
        0,
        2.27 + (7 - i) * 0.083,
        s * (i + 0.5) * 0.185,
        3.73,
        0.21,
        0.24,
      ).rotation.x = s * 0.42
    lantern(g, s * 1.19, 1.38, 1.39)
  }
  box(g, cream, 0, 1.96, 1.26, 3.35, 0.16, 0.24)
  box(g, pine, 0, 2.87, 0, 3.85, 0.23, 0.27)
  for (let i = 0; i < 5; i++) box(g, honey, 0, 0.07, 1.32 + i * 0.29, 1.8, 0.14, 0.285)
  crate(g, 1.46, 0.36, 1.65)
  const mat = group(world, door.x, 0, door.z)
  box(mat, cream, 0, 0.08, 0, 1.71, 0.16, 1.47, 0.12)
  box(mat, teal, 0, 0.16, 0, 1.58, 0.07, 1.34)
  for (const s of sides) box(mat, 0xffffff, s * 0.19, 0.22, 0, 0.58, 0.09, 0.17).rotation.y = -s * 0.72
}
function product(g, id) {
  if (id === 12) return potato(g)
  if (id === 13) return grain(g, true)
  if (id === 3) return yarn(g)
  const o = goods(g, id)
  if (id === 10) ball(o, 0x67ad27, 0.1, 0.26, 0, 0.24, 0.14, 0.14).rotation.z = 0.46
  if (id === 9) ball(o, 0xef3638, 0, 0.31, 0, 0.17)
  return o
}
function platform(g, p, open) {
  const pad = group(g, p.x, 0, p.z)
  const w = p.op < 19 ? 1.98 : 3.88
  const color = open ? [teal, 0x369de9, 0xf79021, 0x9356df][p.op - 17] : 0xb19577
  shade(pad, 0, 0, w + 0.66, 2.2)
  box(pad, oak, 0, 0.05, 0, w, 0.14, 1.69, 0.11)
  box(pad, cream, 0, 0.14, 0, w, 0.1, 1.69)
  box(pad, color, 0, 0.21, 0, w - 0.13, 0.11, 1.55)
  if (p.op < 19) {
    for (const s of sides)
      box(pad, cream, s * 0.18, 0.29, -0.36, 0.55, 0.074, 0.126).rotation.y = s * (p.op === 17 ? 0.57 : -0.57)
  } else if (p.op === 19) {
    crate(pad, 0, 0.55, -0.48)
    for (const s of sides)
      box(pad, cream, 0.72, 0.73, -0.49, s === 1 ? 0.46 : 0.13, s === 1 ? 0.13 : 0.46, 0.13)
  } else {
    // A little parcel cart marks the courier rules.
    for (const s of sides) {
      const o = cyl(pad, 0x593426, s * 0.49, 0.5, -0.1, 0.24, 0.15)
      o.rotation.x = PI / 2
      ball(pad, honey, s * 0.49, 0.5, 0, 0.18)
    }
    box(pad, oak, 0, 0.56, -0.48, 1.59, 0.18, 0.61)
    crate(pad, 0, 0.93, -0.48)
  }
}
export function warehouseRoom(scene, unlocked) {
  const g = new T.Group(),
    loads = new T.Group()
  box(g, 0x77381c, 0, -0.45, -12.97, 12.95, 0.72, 45.3)
  for (let i = 0; i < 57; i++) {
    const z = 8.91 - i * 0.79
    box(g, [0xf4bc6c, 0xe9a85d, 0xf1b25f, 0xf2ba73][i % 4], 0, -0.053, z, 12.68, 0.1, 0.778, 0.035)
    for (const side of sides) ball(g, oak, side * 5.87, 0, z, 0.11, 0.03, 0.11)
  }
  box(g, pine, 0, 0.008, -13, 2.68, 0.024, 43.4)
  for (const s of sides) {
    box(g, cream, s * 1.19, 0.023, -13, 0.064, 0.016, 43)
    for (let k = 0; k < 9; k++) {
      const z = 6.25 - 5.25 * k
      box(g, oak, s * 6.37, 0.62, z - 1.42, 0.24, 1.22, 5.25)
      box(g, honey, s * 6.37, 1.28, z - 1.42, 0.35, 0.15, 5.25)
      box(g, 0x8c4122, s * 6.3, 1, z, 0.48, 2.1, 0.46)
      box(g, cream, s * 6.3, 2.02, z, 0.55, 0.21, 0.54)
      lantern(g, s * 6.3, 2.42, z)
    }
  }
  for (let k = -8; k <= 8; k++) box(g, k % 2 ? 0xa65928 : 0xbb692e, k * 0.77, 1.68, -35.4, 0.76, 3.42, 0.27)
  for (const x of [-4, 0, 4]) {
    box(g, cream, x, 2.14, -35.23, 2.36, 1.86, 0.14)
    for (const s of sides)
      for (const d of sides) box(g, 0x94e4ef, x + 0.55 * s, 2.14 + d * 0.43, -35.15, 1, 0.74, 0.09)
  }
  for (let i = 0; i < 7; i++) {
    for (const s of sides) {
      box(g, 0x68b4a1, s * 0.22, 0.026, -5.25 * i - 1.83, 0.55, 0.02, 0.1).rotation.y = -0.48 * s
      for (let j = 0; j < 8; j++) box(g, 0xecc17c, s * 1.03, 0.028, -5.25 * i - j * 0.655, 0.044, 0.018, 0.29)
    }
  }
  const slots = []
  for (const p of hallPads) {
    const open = p.zone === undefined || unlocked(p.zone)
    platform(g, p, open)
    if (p.op !== 17) continue
    const x = p.x + 1.05,
      z = p.z - 2.37
    const rack = group(g, x, 0, z)
    shade(rack, 0, 0, 4.7, 2.15)
    box(rack, oak, 0, 0.49, 0, 3.99, 0.98, 1.45)
    for (let k = -5; k <= 5; k++)
      box(rack, k % 2 ? 0xce7334 : 0xd9863e, k * 0.348, 0.52, 0.72, 0.34, 0.83, 0.086)
    for (const s of sides) {
      box(rack, honey, 0, 0.95, s * 0.73, 4.13, 0.19, 0.16)
      box(rack, honey, s * 1.98, 0.93, 0, 0.16, 0.23, 1.63)
      box(rack, 0x8c411e, s * 1.83, 0.51, 0.79, 0.2, 0.91, 0.14)
      ball(rack, cream, s * 1.83, 0.74, 0.85, 0.12)
    }
    if (!open) {
      for (const s of sides) box(rack, honey, 0, 1, 0, 3.76, 0.11, 0.25).rotation.y = s * 0.32
      continue
    }
    const items = Array.from({ length: 8 }, (_, k) => {
      const obj = product(loads, p.id)
      obj.position.set(
        x + ((k % 4) - 1.5) * 0.83,
        1.33 + Math.floor(k / 4) * 0.13,
        z + (k < 4 ? 0.31 : -0.32),
      )
      obj.rotation.z = 0.22 * Math.sin(k * 17)
      return obj
    })
    slots.push({ id: p.id, items })
  }
  box(g, cream, 0, 0.076, hallExit.z, 3.76, 0.16, 1.57)
  box(g, 0xdb5634, 0, 0.17, hallExit.z, 3.63, 0.1, 1.47)
  for (const s of sides) {
    for (let j = 0; j < 3; j++) crate(g, s * (3.74 + j * 0.81), 0.28, hallExit.z)
    crate(g, s * 4.2, 0.86, hallExit.z)
    crate(g, s * 5.01, 0.86, hallExit.z)
  }
  bake(g, scene)
  const sync = bake(loads, scene, true)
  return (stock, limit) => {
    for (const { id, items } of slots)
      items.forEach((o, j) => {
        o.scale.setScalar(j < Math.ceil((stock[id] * items.length) / limit) ? 1 : 0.001)
      })
    sync()
  }
}
