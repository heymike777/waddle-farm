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
const smallPen = [rail(-3.69, -2.8, -3.69, 1.21, 4)]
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
  for (const { a, b } of fences) {
    const nearest = closest(p, a, b)
    const d = distance(p, nearest)
    if (d >= clearance) continue
    if (d < 1e-8) {
      // A save from before collisions could be directly on the fence.
      p.x += ((b.z - a.z) * clearance) / distance(a, b)
      p.z -= ((b.x - a.x) * clearance) / distance(a, b)
    } else {
      p.x += ((p.x - nearest.x) * (clearance - d)) / d
      p.z += ((p.z - nearest.z) * (clearance - d)) / d
    }
  }
}

const side = (a, b, p) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)
export function missesPlayer(from, to, player, radius) {
  return !player || distance(player, closest(player, from, to)) >= radius - 1e-6
}

function clear(from, to, fences, player, radius) {
  if (!missesPlayer(from, to, player, radius)) return false
  for (const { a, b } of fences) {
    if (side(a, b, from) * side(a, b, to) < 0 && side(from, to, a) * side(from, to, b) < 0) return false
    // Both endpoints of the walk are already outside the fence.
    if (
      distance(a, closest(a, from, to)) < clearance - 1e-6 ||
      distance(b, closest(b, from, to)) < clearance - 1e-6
    )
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
  for (const { a, b } of fences) {
    for (const end of [a, b]) {
      for (const dx of [-0.74, 0, 0.74])
        for (const dz of [-0.74, 0, 0.74]) {
          const p = { x: end.x + dx, z: end.z + dz }
          if (fences.every(({ a, b }) => distance(p, closest(p, a, b)) >= clearance)) nodes.push(p)
        }
    }
  }
  if (player) {
    // The chords between neighbouring points must also clear the circle.
    const r = radius * 1.06
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6
      const p = { x: player.x + r * Math.cos(angle), z: player.z + r * Math.sin(angle) }
      if (fences.every(({ a, b }) => distance(p, closest(p, a, b)) >= clearance)) nodes.push(p)
    }
  }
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
