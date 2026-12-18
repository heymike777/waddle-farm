import { route, rank } from './estate.js'
import { span, laneZ } from './grounds.js'

// Two facing rows. Each new pair opens a shortcut across the creek.
export const rowDepth = 22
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
  if (!open) return
  const dir = south(i) ? -1 : 1
  if (oldZ * dir > (south(i) ? 8.65 : 8.15)) p.x = Math.min(bridgeX + 0.74, Math.max(bridgeX - 0.74, p.x))
  if (Math.abs(p.x - bridgeX) <= 0.75)
    p.z = dir * Math.max(south(i) ? -8.15 : -8.65, Math.min(rowDepth / 2 + 0.02, dir * p.z))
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
