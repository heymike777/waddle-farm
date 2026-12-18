import { bagOrder, potatoes } from './backpack.js'

// Each link is the local slope of the stack in world space. Lower links are
// stiffer, so a change of direction travels from the rack to the tip.
export function carrotStack(count) {
  const links = Array.from({ length: count }, (_, i) => ({
    frequency: 10 + 20 / (1 + 0.85 * i),
    flex: 1 - Math.exp(-0.49 * i),
    x: 0,
    z: 0,
    vx: 0,
    vz: 0,
    driveX: 0,
    driveZ: 0,
    position: { x: 0, y: 0, z: 0 },
    tilt: 0,
    pitch: 0,
  }))
  let backX, backZ
  return function update(dt, anchor, dx, dz, phase, speed, face, time) {
    // The rack swings around the duck as he turns. The top follows that arc late.
    const facingX = Math.sin(face),
      facingZ = Math.cos(face)
    backX ??= facingX
    backZ ??= facingZ
    const follow = 1 - Math.exp(-dt * 8)
    backX += (facingX - backX) * follow
    backZ += (facingZ - backZ) * follow
    const steps = Math.ceil(dt * 120)
    const h = dt / steps
    const transfer = 1 - Math.exp(-h * 52)
    for (let n = 0; n < steps; n++) {
      // Pass motion up one layer at a time, including layers about to be picked up.
      let ux = dx,
        uz = dz
      for (const link of links) {
        const w = link.frequency
        const trail = 0.14 * link.flex
        const inertia = 3.2 + 5.2 * link.flex + 17 * link.flex * (1 - link.flex)
        const dvx = (ux - link.driveX) * transfer
        const dvz = (uz - link.driveZ) * transfer
        link.driveX += dvx
        link.driveZ += dvz
        ux = link.driveX
        uz = link.driveZ
        link.vx -= h * (w * w * (link.x + trail * ux) + 1.08 * w * link.vx) + inertia * dvx
        link.vz -= h * (w * w * (link.z + trail * uz) + 1.08 * w * link.vz) + inertia * dvz
        link.x += h * link.vx
        link.z += h * link.vz
      }
    }
    let { x, y, z } = anchor
    for (let i = 0; i < links.length; i++) {
      const link = links[i]
      const sway = speed * 0.096 * Math.cos(phase - 0.46 * i) + 0.023 * Math.sin(time * 3 - i * 0.29)
      const drag = 0.16 * link.flex
      const sx = link.x + facingZ * sway + drag * (facingX - backX)
      const sz = (link.z - facingX * sway + drag * (facingZ - backZ)) * 0.56
      // Normalize the tangent so a sprint or U-turn can't pull the layers apart.
      const len = 0.63 / Math.hypot(sx, 1, sz)
      if (i > 0) {
        x += len * sx
        y += len
        z += len * sz
      }
      link.position.x = x
      link.position.y = y
      link.position.z = z
      link.tilt = -Math.atan(sx)
      link.pitch = Math.atan(sz)
    }
    return links
  }
}

export const layerSize = (id) => (id === 2 ? 6 : id === 3 ? 3 : 1)
export const layerLimit = (id) => (id === 1 || id === potatoes ? 10 : 5)

// Reserve one layer per product before distributing spare space. Keep like
// products together so that the stack stays stable across zone changes.
export function cargoLayout(counts) {
  const layers = counts.map(() => 0)
  let room = Math.max(10, counts.filter(Boolean).length)
  for (let round = 0; round < 10 && room > 0; round++) {
    for (const id of bagOrder) {
      if (!room) break
      if (round >= layerLimit(id) || round * layerSize(id) >= counts[id]) continue
      layers[id]++
      room--
    }
  }
  return bagOrder.flatMap((id) => Array(layers[id]).fill(id))
}
