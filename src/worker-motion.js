import { missesPlayer, penRoute, resolveFences } from './pen-fences.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Stop the player's inward step but retain motion along the edge. Workers
// are never pushed, including during a pickup or a pending network action.
const inside = (p, h) => h && distance(p, h) < h.radius - 1e-6

export function resolveWorkers(p, workers, fences, previous, maxStep) {
  let hit = false
  for (const h of workers) {
    if (!inside(p, h)) continue
    const d = distance(p, h)
    // An old save or newly hired helper can start at the same spot.
    const dx = d ? (p.x - h.x) / d : 1
    const dz = d ? (p.z - h.z) / d : 0
    p.x = h.x + dx * h.radius
    p.z = h.z + dz * h.radius
    hit = true
  }
  if (!hit) return
  resolveFences(p, fences)
  // In a narrow gap the fence correction can put us back inside a worker.
  // Reject that step instead of squeezing through either body.
  const blocked = workers.find((h) => inside(p, h))
  if (!blocked && distance(p, previous) <= maxStep + 1e-6) return
  if (!workers.some((h) => inside(previous, h))) {
    p.x = previous.x
    p.z = previous.z
  } else if (blocked) {
    // A restored overlap has no safe previous step. Find the nearest free
    // side instead of repeatedly pushing the player into the same post.
    const facing = Math.atan2(previous.z - blocked.z, previous.x - blocked.x)
    for (let i = 1; i <= 16; i++) {
      const angle = facing + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 8
      const spot = {
        x: blocked.x + blocked.radius * Math.cos(angle),
        z: blocked.z + blocked.radius * Math.sin(angle),
      }
      resolveFences(spot, fences)
      if (!workers.some((h) => inside(spot, h))) {
        p.x = spot.x
        p.z = spot.z
        break
      }
    }
  }
}

// When a stop is occupied, approach another side of the same interaction
// area. Never send a pickup or sale from outside its accepted radius.
function approach(point, player, radius, fences) {
  if (!player || distance(point, player) >= radius) return { ...point }
  const { center = point, reach } = point
  if (!reach) return
  const angle = Math.atan2(center.z - player.z, center.x - player.x)
  let best,
    cost = Infinity
  for (let i = 0; i < 16; i++) {
    const a = angle + (i * Math.PI) / 8
    const p = { x: center.x + reach * Math.cos(a), z: center.z + reach * Math.sin(a) }
    resolveFences(p, fences)
    const d = distance(p, point)
    if (d < cost && distance(p, center) <= reach + 1e-6 && distance(p, player) >= radius) {
      cost = d
      best = p
    }
  }
  return best
}

// Reuse the route while the player stands still. Recheck the entire next
// segment even for small movements to prevent cutting through a moving player.
export function walkWorker(h, dt, speed, point, player, fences = []) {
  const moved = player
    ? !h.obstacle || distance(player, h.obstacle) > (h.target ? 0.14 : 0.001)
    : !!h.obstacle
  if (h.goal !== point || moved || (h.target && !missesPlayer(h, h.target, player, h.radius))) {
    h.goal = point
    h.obstacle = player && { x: player.x, z: player.z }
    const goal = approach(point, player, h.radius, fences)
    h.target = goal && penRoute(h, goal, fences, player, h.radius)
  }
  const target = h.target
  if (!target) return false
  const d = distance(h, target)
  const final = !target.next && target.x === point.x && target.z === point.z
  const left = d - (final ? (point.stop ?? 0) : 0)
  if (left <= 0.001) {
    if (!target.next) return true
    h.target = target.next
    return false
  }
  const turn = Math.atan2(target.x - h.x, target.z - h.z) - h.angle
  h.angle += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 15))
  const step = Math.min(left, dt * speed)
  h.x += ((target.x - h.x) * step) / d
  h.z += ((target.z - h.z) * step) / d
  h.phase += step * 4.5
  h.walk = target.next ? 1 : Math.min(1, left / 0.25)
  return false
}
