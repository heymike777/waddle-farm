import { route, rank } from './estate.js'
import { span, laneZ, workshopStart } from './grounds.js'

// Two facing rows. Each new pair opens a shortcut across the creek.
export const rowDepth = 22
export const creekHalfWidth = 2.15
// Leave space for the irregular waterline, fence posts and their shadows.
export const bankFence = rowDepth / 2 - creekHalfWidth - 0.53
export const bridgeX = -5.95
export const south = (i) => rank(i) >= 5
export const column = (i) => (south(i) ? 9 - rank(i) : rank(i))
export const across = (i) => route[9 - rank(i)]
export const adjacent = (i, east) => {
  const c = column(i) + (east ? -1 : 1)
  return c < 0 || c > 4 ? undefined : route[south(i) ? 9 - c : c]
}
export const offset = (i, j) => ({
  x: (column(i) - column(j)) * span,
  z: (Number(south(j)) - Number(south(i))) * rowDepth,
})
export function bridgeBounds(p, oldZ, i, open) {
  if (i === 0 && p.x > workshopStart) return
  const lower = south(i)
  const dir = lower ? -1 : 1
  if (open && oldZ * dir > 8.15 && Math.abs(p.x - bridgeX) < 1.1)
    p.x = Math.min(bridgeX + 0.74, Math.max(bridgeX - 0.74, p.x))
  if (open && Math.abs(p.x - bridgeX) <= 0.75) {
    p.z = dir * Math.max(lower ? -8.15 : -8.65, Math.min(rowDepth / 2 + 0.02, dir * p.z))
    return
  }
  // Keep the walkable strip inland of the rail, including on an old save
  // whose last player position is now on the other side of the fence.
  if (lower) p.z = Math.max(p.z, p.x > -0.55 ? -bankFence + 0.64 : -8.15)
  else {
    if (p.x > -5.15 && p.x < -1.2) p.z = Math.min(p.z, bankFence - 0.64)
    // Slide along the queue from either direction without blocking the road.
    if (p.x > 5.85 && p.z > 1.78) {
      if (oldZ <= 1.78) p.z = 1.78
      else p.x = 5.85
    }
    if (p.x > 3.7) p.z = Math.min(p.z, 5.4 - (p.x - 4.22) * 0.58)
  }
}

// Cart routes go down the lanes and use the same bridges as the player.
export function itinerary(i, j, start, end, lane = 0) {
  const delta = offset(i, j)
  const road = laneZ + lane
  const points = [start, { x: start.x + lane, z: road }]
  if (delta.z) {
    // The partner of an unlocked southern zone is always open.
    const x = bridgeX + lane + (south(i) ? 0 : delta.x)
    points.push({ x, z: road }, { x, z: delta.z + road })
  }
  points.push({ x: delta.x + end.x + lane, z: delta.z + road }, { x: delta.x + end.x, z: delta.z + end.z })
  let length = 0
  const segments = points.slice(1).map((b, j) => {
    const a = points[j],
      dx = b.x - a.x,
      dz = b.z - a.z
    const n = Math.hypot(dx, dz)
    length += n
    return { a, dx, dz, n, last: length }
  })
  return (u) => {
    const dist = u * length
    const { a, dx, dz, n, last } = segments.find((q) => q.last >= dist) ?? segments.at(-1)
    const portion = n ? (dist - last + n) / n : 1
    return { x: a.x + dx * portion, z: a.z + dz * portion, angle: Math.atan2(dx, dz) }
  }
}
