import { Group } from 'three'
import { group, bake, disposeModel, ball, box, cyl, ring, line, shade, PI } from './toys.js'
import { accessory } from './accessories.js'
import { flower, lily, tree } from './farm.js'
import { shore, laneZ, workshopX as center, workshopStart, dockStart } from './grounds.js'
import { pads } from './estate.js'

const wood = 0xc36a31,
  honey = 0xffb84f,
  cream = 0xfff1cc,
  teal = 0x14b7a4
export const landing = { x: 11.27, z: 1.84 }
export const bridge = { x: 9.95, z: laneZ }
export const onIsland = (p) => p.x >= bridge.x

// A narrow bridge opens onto the circular apron. Keep the player clear of the workbench.
export function workshopBounds(p, oldX, hasTruck = false) {
  if (oldX <= workshopStart && Math.abs(p.z - bridge.z) > 0.85) p.x = Math.min(p.x, workshopStart, shore(p.z) - 1.42)
  if (p.x <= workshopStart) return
  if (hasTruck && p.x >= dockStart) {
    p.x = Math.min(p.x, 23.63)
    if (p.x < 17.32) p.z = Math.max(-0.4, Math.min(1.16, p.z))
    else p.z = Math.max(0.52, Math.min(3.12, p.z))
    return
  }
  const dx = p.x - center
  const half = Math.sqrt(Math.max(0, 2.98 ** 2 - dx * dx))
  const width = dx < 0 ? Math.max(0.85, half) : half
  p.z = Math.max(-1.6, bridge.z - width, Math.min(bridge.z + width, p.z))
  p.x = Math.min(p.x, center + 2.98)
}

function pier(g) {
  for (let j = 0; j < 11; j++) {
    const x = 5.98 + j * 0.41
    box(g, j % 3 ? 0xf6a04b : 0xfdb65e, x, 0.095, bridge.z, 0.407, 0.2, 2.56, 0.034).finish = 'wood'
    for (const s of [-1, 1]) cyl(g, 0x854020, x, 0.197, bridge.z + s * 0.99, 0.038, 0.018)
  }
  for (const s of [-1, 1]) {
    const z = bridge.z + s * 1.17
    for (let j = 0; j < 3; j++) {
      const x = 6.05 + j * 2
      cyl(g, wood, x, 0.43, z, 0.147, 0.92)
      cyl(g, honey, x, 0.89, z, 0.155, 0.055)
      for (const y of [0.71, 0.79]) ring(g, cream, x, y, z, 0.15, 0.04)
      if (j < 2)
        line(
          g,
          cream,
          [
            [x, 0.74, z],
            [x + 1, 0.42, z],
            [x + 2, 0.74, z],
          ],
          0.045,
        )
    }
  }
}

function spool(parent, x, y, z, color) {
  for (const d of [-1, 1]) cyl(parent, honey, x, y + d * 0.27, z, 0.3, 0.08)
  cyl(parent, color, x, y, z, 0.246, 0.48)
  for (let n = -2; n <= 2; n++) ring(parent, color, x, y + n * 0.091, z, 0.22, 0.05)
}

function atelier(g) {
  const booth = group(g, 0, 0, -2.95)
  box(booth, wood, 0, 0.48, 0, 3.84, 0.94, 0.86)
  for (let j = -5; j <= 5; j++)
    box(booth, j % 2 ? 0xef923c : 0xffa844, j * 0.337, 0.53, 0.44, 0.33, 0.82, 0.07)
  box(booth, honey, 0, 0.98, 0, 4.12, 0.16, 1.08)
  for (const d of [-1, 1]) {
    cyl(booth, wood, d * 1.84, 1.74, -0.25, 0.092, 2.08)
    ball(booth, honey, d * 1.84, 3.13, -0.25, 0.29)
  }
  for (let n = -4; n <= 4; n++) {
    const c = n % 2 ? cream : teal
    box(booth, c, n * 0.49, 2.82, -0.1, 0.5, 0.18, 1.58).rotation.x = 0.29
    ball(booth, c, n * 0.49, 2.53, 0.6, 0.5, 0.52, 0.24)
  }
  spool(booth, -1.42, 1.37, 0.09, 0xfe5761)
  spool(booth, -0.81, 1.37, 0.03, teal)
  spool(booth, -1.12, 1.98, 0, 0x9256ee)
  // Cast-iron sewing machine, flywheel and needle.
  const machine = group(booth, 0.93, 1.15, 0.1)
  const iron = 0x214868
  box(machine, iron, 0, 0, 0, 1.34, 0.18, 0.62)
  box(machine, iron, 0.38, 0.42, 0, 0.37, 0.86, 0.43, 0.13)
  box(machine, iron, -0.04, 0.74, 0, 1.24, 0.35, 0.41, 0.12)
  box(machine, iron, -0.48, 0.57, 0, 0.36, 0.52, 0.42, 0.09)
  cyl(machine, cream, -0.48, 0.21, 0, 0.026, 0.26)
  ring(machine, honey, 0.37, 0.61, 0.26, 0.18, 0.042).rotation.x = 0
  ball(machine, honey, 0.37, 0.61, 0.26, 0.14)
}

export function workshop(scene) {
  const island = new Group()
  const g = new Group()
  scene.add(island)
  const base = group(g, center, 0, bridge.z)
  cyl(base, 0xce8040, 0, -0.08, 0, 4.28, 0.38, 0.97, 72)
  cyl(base, 0xaeeb43, 0, 0.095, 0, 4.17, 0.15, 0.99, 72)
  cyl(base, 0xf9be70, 0, 0.164, 0, 3.18, 0.036, 1, 64)
  pier(g)
  atelier(base)
  for (const s of [-1, 1]) {
    tree(base, s * 2.89, -2.22, 0.68)
    for (let n = 0; n < 4; n++) {
      const a = 0.41 + 0.34 * n
      const flowers = group(base, s * 3.62 * Math.cos(a), 0.17, 3.62 * Math.sin(a))
      flower(flowers, 0, 0, 1.15)
    }
  }
  for (const [x, z] of [
    [9, -2.67],
    [10.33, -4.25],
    [16.5, 3.85],
    [11.77, 5.21],
  ])
    lily(g, x, z, 0.36, x)
  const pad = group(g, pads[0].x, 0.18, pads[0].z)
  shade(pad, 0, 0, 3.2, 2.9)
  cyl(pad, 0x813c22, 0, 0.08, 0, 1.12, 0.19)
  cyl(pad, honey, 0, 0.18, 0, 1.09, 0.11)
  cyl(pad, 0x088184, 0, 0.25, 0, 1.01, 0.12)
  ring(pad, cream, 0, 0.32, 0, 0.94, 0.034)
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12
    box(pad, 0x9fffe0, 0.81 * Math.sin(a), 0.32, 0.81 * Math.cos(a), 0.11, 0.018, 0.035).rotation.y = a
  }
  bake(g, island)
  let current, model, spin, animate, sync
  return (visible, pack, t, near) => {
    island.visible = visible
    if (!visible) return
    if (pack !== current) {
      if (model) disposeModel(model)
      current = pack
      model = group(island)
      spin = new Group()
      animate = accessory(spin, pack === 'none' ? 'crate' : pack)
      spin.scale.setScalar(pack === 'exchange' ? 1.55 : 1.33)
      sync = bake(spin, model, true)
    }
    // Float beside the character while the pad is occupied, clear of tall hats.
    spin.position.set(
      pads[0].x + 1.42 * near,
      1.58 + 0.085 * Math.sin(t * 2.4) + near * 1.16,
      pads[0].z - near * 0.49,
    )
    spin.rotation.y = PI + t * 1.04
    animate?.(t)
    sync()
  }
}
