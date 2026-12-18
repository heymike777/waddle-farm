import { basket, basketBody, feeder, nests, penPlots, penAt, eggsDue } from './coop.js'
import { walkWorker } from './worker-motion.js'
import { penObstacles } from './pen-fences.js'
import { sale } from './rules.js'

const nestStops = nests.map((p) => ({ ...p, reach: 0.58 }))
const troughStop = { x: feeder.x + 0.81, z: feeder.z - 0.23, center: feeder, reach: 0.85 }
const basketStop = { x: basket.x + 0.8, z: basket.z - 1.12, center: basketBody.b, reach: 1.21 }
const stallStop = { x: sale.x - 0.42, z: sale.z - 0.17, center: sale, reach: 0.96 }

export function penHand(role) {
  return {
    ...(role ? { x: 0.44, z: 3.3 } : troughStop),
    role,
    radius: 0.95,
    angle: 0,
    walk: 0,
    phase: 0,
    wait: 0,
  }
}

// Recheck availability every frame: the player may reach the same spot first.
function task(h, s, zone, t, player) {
  const { cut, room, eggs, stored } = penAt(s, t, zone)
  const load = s.jobs[h.role + 1]
  const occupied = (p) => player && Math.hypot(player.x - p.x, player.z - p.z) < h.radius - 0.56
  const nearest = (points, mask) => {
    let best = -1,
      d = Infinity
    for (const [j, p] of points.entries()) {
      if (!(mask & (1 << j)) || occupied(p)) continue
      const distance = (p.x - h.x) ** 2 + (p.z - h.z) ** 2
      if (distance < d) {
        best = j
        d = distance
      }
    }
    return best
  }
  if (!h.role) {
    if (room <= 0) return
    if (load) return { op: 15, arg: 0, point: troughStop }
    if (zone === 2) return
    const plots = penPlots(s, zone)
    if (h.plot === undefined || cut & (1 << h.plot) || occupied(plots[h.plot])) h.plot = nearest(plots, ~cut)
    if (h.plot < 0) {
      h.plot = undefined
      return
    }
    return { op: 14, arg: 0, point: { ...plots[h.plot], reach: 0.58 } }
  }
  const due = eggsDue(s) + Number(zone === 3)
  if (load && (load >= due || (!stored && !eggs))) return { op: 17, arg: 0, point: stallStop }
  if (stored) return { op: 16, arg: 6, point: basketStop }
  if (eggs && zone === 2) {
    const arg = nearest(nests, eggs)
    if (arg >= 0) return { op: 16, arg, point: nestStops[arg] }
    if (load) return { op: 17, arg: 0, point: stallStop }
  }
}

export function stepPenHand(h, s, zone, dt, at, player) {
  const t = Math.floor(at / 1000)
  h.walk = 0
  h.wait = Math.max(0, h.wait - dt)
  if (h.wait || h.busy) return
  const job = task(h, s, zone, t, player)
  if (!job) return
  const { point, op, arg } = job
  if (!walkWorker(h, dt, 3.1, point, player, penObstacles(zone, s))) return
  if (t < s.handTimes[h.role] + 2) return
  return { zone, op, arg, at, x: h.x, z: h.z }
}
