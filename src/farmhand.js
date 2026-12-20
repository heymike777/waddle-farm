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
    delivering: false,
    canSupply: false,
    storing: false,
    pick: -1,
  }
}

// A completed sale earns one optional supply trip. Choose the destination
// at the first plant, never divert a customer's basket on the way to the stall.
export function stepHand(h, dt, due, ripe, player, request) {
  h.wait = Math.max(0, h.wait - dt)
  h.walk = 0
  if (h.wait) return
  h.pick = -1
  if (h.busy) return
  const distance = (p) => Math.hypot(p.x - h.x, p.z - h.z)
  if (h.storing && !request) h.storing = false
  if (!h.cargo) h.delivering = false
  else if (h.cargo >= Math.min(h.storing ? request.amount : due, largestOrder)) h.delivering = true
  let plot = -1,
    nearest = Infinity
  if (!h.delivering) {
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
      h.delivering = true
    }
  }
  if (h.delivering && h.storing) {
    if (walkWorker(h, dt, 3.2, request.point, player)) return 'store'
    if (h.target) return
    // The player is blocking the loading point. Sell this basket instead.
    h.storing = false
  }
  // The lane is a waypoint, not a required contact. Bypass it when occupied.
  const crossing =
    (h.delivering ? h.z < lane.z - 0.1 : h.z > lane.z + 0.1) &&
    (!player || Math.hypot(player.x - lane.x, player.z - lane.z) > h.radius + 0.15)
  const target = crossing ? lane : h.delivering ? stall : plants[plot]
  if (!walkWorker(h, dt, 3.35, target, player) || crossing) return
  if (h.delivering) {
    const turn = Math.atan2(customerSpot.x - h.x, customerSpot.z - h.z) - h.angle
    h.angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 15))
    return 20
  }
  if (!h.cargo) {
    h.storing = h.canSupply && !!request
    h.canSupply = false
  }
  return plot
}

export function storedBasket(h, remaining) {
  h.cargo = remaining
  h.storing = false
  h.wait = 0.32
}

export function handAction(h, plot) {
  h.wait = 0.32
  h.pick = plot
  h.cargo += plot === 20 ? -1 : 1
}
