import { basket, feeder, nests, penAt, eggsDue } from './coop.js'
import { penFences, penRoute } from './pen-fences.js'
import { plotAt, sale } from './rules.js'

const plots = Array.from({ length: 20 }, (_, i) => plotAt(i))
const troughStop = { x: feeder.x + 0.81, z: feeder.z - 0.23 }
const basketStop = { x: basket.x + 1, z: basket.z - 0.35 }
const stallStop = { x: sale.x - 0.42, z: sale.z - 0.17 }

export function penHand(role) {
  return { ...(role ? { x: 0.44, z: 3.3 } : troughStop), role, angle: 0, walk: 0, phase: 0, wait: 0 }
}

// Recheck availability every frame: the player may reach the same spot first.
function task(h, s, zone, t) {
  const { cut, room, eggs, stored } = penAt(s, t, zone)
  const load = s.jobs[h.role + 1]
  const nearest = (points, mask) => {
    let best = -1,
      d = Infinity
    for (const [j, p] of points.entries()) {
      if (!(mask & (1 << j))) continue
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
    if (h.plot === undefined || cut & (1 << h.plot)) h.plot = nearest(plots, ~cut)
    if (h.plot < 0) {
      h.plot = undefined
      return
    }
    return { op: 14, arg: 0, point: plots[h.plot] }
  }
  const due = eggsDue(s) + Number(zone === 3)
  if (load && (load >= due || (!stored && !eggs))) return { op: 17, arg: 0, point: stallStop }
  if (stored) return { op: 16, arg: 6, point: basketStop }
  if (eggs && zone === 2) {
    const arg = nearest(nests, eggs)
    return { op: 16, arg, point: nests[arg] }
  }
}

export function stepPenHand(h, s, zone, dt, at) {
  const t = Math.floor(at / 1000)
  h.walk = 0
  h.wait = Math.max(0, h.wait - dt)
  if (h.wait || h.busy) return
  const job = task(h, s, zone, t)
  if (!job) return
  const { point, op, arg } = job
  if (h.goal !== point) {
    h.goal = point
    h.target = penRoute(h, { ...point }, penFences(zone))
  }
  const dx = h.target.x - h.x,
    dz = h.target.z - h.z
  const d = Math.hypot(dx, dz)
  if (d > 0.001) {
    const turn = Math.atan2(dx, dz) - h.angle
    h.angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 14))
    const step = Math.min(d, dt * 3.1)
    h.x += (step * dx) / d
    h.z += (step * dz) / d
    h.phase += step * 4.5
    h.walk = Math.min(1, d / 0.25)
    return
  }
  if (h.target.next) {
    h.target = h.target.next
    return
  }
  if (t < s.handTimes[h.role] + 2) return
  return { zone, op, arg, at, x: h.x, z: h.z }
}
