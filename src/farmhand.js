import { walkWorker } from './worker-motion.js'
import { plotAt, sale } from './rules.js'
import { customerSpot, largestOrder } from './market.js'

const plants = Array.from({ length: 20 }, (_, i) => ({ ...plotAt(i), reach: 0.58, stop: 0.34 }))
// Pass between the bag platform and the player spawn on both trips.
const lane = { x: -1.35, z: 0.84 }
const stall = { x: sale.x - 0.76, z: sale.z - 0.08, center: sale, reach: 1.26 }
export const home = { x: -3.86, z: -2.51, cargo: 0 }
export function farmhand(field) {
  return {
    ...(field.hand ?? home),
    radius: 1.12,
    angle: 0,
    walk: 0,
    phase: 0,
    wait: 0.35,
    selling: false,
    pick: -1,
  }
}

// Walk up to the nearest ripe plant, then commit to the trip to the stall.
// The player can take a target or finish the order while the hand is walking.
export function stepHand(h, dt, due, ripe, player) {
  h.wait = Math.max(0, h.wait - dt)
  h.walk = 0
  if (h.wait || h.busy) return
  const distance = (p) => Math.hypot(p.x - h.x, p.z - h.z)
  if (!h.cargo) h.selling = false
  else if (h.cargo >= Math.min(due, largestOrder)) h.selling = true
  let plot = -1,
    nearest = Infinity
  if (!h.selling) {
    for (let i = 0; i < plants.length; i++) {
      if (
        !ripe(i) ||
        (player && Math.hypot(player.x - plants[i].x, player.z - plants[i].z) < h.radius - 0.56)
      )
        continue
      const d = distance(plants[i])
      if (d < nearest) {
        nearest = d
        plot = i
      }
    }
    if (plot < 0) {
      if (!h.cargo) return
      h.selling = true
    }
  }
  // The lane is a waypoint, not a required contact. Bypass it when occupied.
  const crossing =
    (h.selling ? h.z < lane.z - 0.1 : h.z > lane.z + 0.1) &&
    (!player || Math.hypot(player.x - lane.x, player.z - lane.z) > h.radius + 0.15)
  const target = crossing ? lane : h.selling ? stall : plants[plot]
  if (!walkWorker(h, dt, 3.35, target, player) || crossing) return
  if (h.selling) {
    const turn = Math.atan2(customerSpot.x - h.x, customerSpot.z - h.z) - h.angle
    h.angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 15))
  }
  return h.selling ? 20 : plot
}

export function handAction(h, plot) {
  h.wait = 0.32
  h.pick = plot
  h.cargo += plot === 20 ? -1 : 1
}
