import { windmills } from './work-sites.js'
import { henSlot } from './economy.js'
import { eggBin } from './mixed-pen.js'
import { basketBody, hasBasket } from './coop.js'

// Endpoints and number of rail sections, shared with the scene builders.
const rail = (x, z, endX, endZ, sections) => ({
  a: { x, z },
  b: { x: endX, z: endZ },
  sections,
})
const pens = [
  rail(-3.47, -2.31, -3.47, 2.38, 4),
  rail(-3.47, 2.38, -1.7, 2.75, 2),
  rail(1.24, -1.72, 1.24, 0.3, 2),
]
const penWithBasket = [...pens, basketBody]
const mills = windmills.map((point) => ({ a: point, b: point, radius: point.radius }))
const singleMill = mills.slice(0, 1)
export function penObstacles(stage, state) {
  if (stage === 4) return state?.upgrades?.[0] ? mills : singleMill
  if (
    stage >= 4 &&
    henSlot[stage] >= 0 &&
    state &&
    (state.upgrades[henSlot[stage] + 2] === 2 || state.stored)
  )
    return mixedBasket
  if (stage === 2 && state && !hasBasket(state, stage)) return pens
  return stage === 2 || stage === 3 ? penWithBasket : penFences(stage)
}
const smallPen = [rail(-3.69, -2.8, -3.69, 1.21, 4)]
const mixedBasket = [
  ...smallPen,
  { a: { x: eggBin.x - 0.1, z: eggBin.z }, b: { x: eggBin.x + 0.1, z: eggBin.z }, radius: 0.75 },
]
const none = []
export function penFences(stage) {
  if (stage === 2 || stage === 3) return pens
  if (stage === 5 || stage === 6 || stage === 8) return smallPen
  return none
}

// The player's footprint plus half a post. Larger than a full frame's
// travel at maximum speed, so a step cannot jump across the centre line.
const clearance = 0.56
function closest(p, a, b) {
  const x = b.x - a.x,
    z = b.z - a.z
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)))
  return { x: a.x + x * t, z: a.z + z * t }
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Project out of the rail capsules. Along the rails the tangential component
// of the step remains, and at the ends the player slides around the post.
export function resolveFences(p, fences) {
  // At the left handle the post and rim overlap. Resolve both constraints.
  for (let pass = 0; pass < 8; pass++) {
    let hit = false
    for (const { a, b, radius = clearance } of fences) {
      const nearest = closest(p, a, b)
      const d = distance(p, nearest)
      if (d >= radius - 1e-8) continue
      hit = true
      if (d < 1e-8) {
        // Older saves can start on a rail or at the centre of a round tower.
        const length = distance(a, b)
        p.x += length ? ((b.z - a.z) * radius) / length : radius
        if (length) p.z -= ((b.x - a.x) * radius) / length
      } else {
        p.x += ((p.x - nearest.x) * (radius - d)) / d
        p.z += ((p.z - nearest.z) * (radius - d)) / d
      }
    }
    if (!hit) break
  }
}

const side = (a, b, p) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)
export function missesPlayer(from, to, player, radius) {
  return !player || distance(player, closest(player, from, to)) >= radius - 1e-6
}

function clear(from, to, fences, player, radius) {
  if (!missesPlayer(from, to, player, radius)) return false
  for (const { a, b, radius: r = clearance } of fences) {
    if (side(a, b, from) * side(a, b, to) < 0 && side(from, to, a) * side(from, to, b) < 0) return false
    // Both endpoints of the walk are already outside the fence.
    if (distance(a, closest(a, from, to)) < r - 1e-6 || distance(b, closest(b, from, to)) < r - 1e-6)
      return false
  }
  return true
}

// Taps and automatic walks share the same visibility graph. Helpers also
// include the player's footprint, so detours respect both rails and posts.
export function penRoute(start, goal, fences, player, radius) {
  if (!fences.length && !player) return goal
  resolveFences(goal, fences)
  if (clear(start, goal, fences, player, radius)) return goal
  const nodes = [start, goal]
  const add = (p) => {
    if (fences.every(({ a, b, radius: r = clearance }) => distance(p, closest(p, a, b)) >= r)) nodes.push(p)
  }
  function around(center, r) {
    // The chords between neighbouring points must also clear the circle.
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6
      add({ x: center.x + r * 1.06 * Math.cos(angle), z: center.z + r * 1.06 * Math.sin(angle) })
    }
  }
  for (const { a, b, radius: r } of fences) {
    for (const end of a === b ? [a] : [a, b]) {
      if (r) around(end, r)
      else
        for (const dx of [-0.74, 0, 0.74])
          for (const dz of [-0.74, 0, 0.74]) add({ x: end.x + dx, z: end.z + dz })
    }
  }
  if (player) around(player, radius)
  const costs = nodes.map(() => Infinity)
  const via = []
  const open = new Set(nodes.keys())
  costs[0] = 0
  while (open.size) {
    let i
    for (const j of open) if (costs[j] < (costs[i] ?? Infinity)) i = j
    if (i === undefined) return player ? null : goal
    if (i === 1) break
    open.delete(i)
    for (const j of open) {
      const cost = costs[i] + distance(nodes[i], nodes[j])
      if (cost < costs[j] && clear(nodes[i], nodes[j], fences, player, radius)) {
        costs[j] = cost
        via[j] = i
      }
    }
  }
  let next = goal
  for (let i = via[1]; i; i = via[i]) next = { ...nodes[i], next }
  return next
}
