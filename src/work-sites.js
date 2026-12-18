import { padLocations } from './economy.js'
import { capacity } from './backpack.js'
import { plotAt, regrow } from './rules.js'

// Millimetre coordinates also compiled into the Devnet program.
const points = (pairs) => pairs.map(([x, z]) => ({ x, z }))
export const buildSites = padLocations.map((zone) => points(zone.map(([x, z]) => [x / 1000, z / 1000])))
const coopIcons = ['🐔', '⚡', '🥚']
const dairyIcons = ['🏠', '⚡', '🐄']
export const buildIcons = [
  [],
  [],
  ['🐔', '⚡', '🌾', '🥚', '🥚'],
  ['🐑', '🌿', '✂️', '🌿', '🧶', '🧶'],
  ['⚒️', '🌾', '🌾'],
  [...dairyIcons, ...coopIcons, '🥛'],
  ['🔥', '🌾', ...coopIcons, ...dairyIcons, '🍞'],
  [...Array(6).fill('🐝'), '🍎'],
  ['🌾', '🐔', '🥣', '🍞', '🪙', ...coopIcons],
  ['🥕', '🥛', '🍞', '🍯', ...dairyIcons, '🧺'],
]
export const windmills = [
  { x: 2.2, z: -4.58, radius: 1.1 },
  { x: 2.94, z: -2.32, radius: 0.94 },
]
export const secondCow = { x: 2.14, z: -5.15, size: 1.44 }
// The cow stands behind the feeding point so its muzzle reaches the player.
export const dairyCow = { x: 2.18, z: -3.1, size: 1.5 }
export const stations = points([
  [0, 0],
  [-2.1, -1.84],
  [1, -4.23],
  [1.94, -2.04],
  [-1.98, 3.18],
  [-1.95, 3.64],
])
export function station(i, op) {
  if (i === 9 && op === 4) return { x: -0.43, z: 2.08 }
  if (i === 9 && op === 5) return { x: -2.95, z: 1.75 }
  return stations[op]
}
export const nearSite = (p, q, r) =>
  (Math.round(p.x * 1000) - Math.round(q.x * 1000)) ** 2 +
    (Math.round(p.z * 1000) - Math.round(q.z * 1000)) ** 2 <=
  r * r
export const plots = Array.from({ length: 20 }, (_, j) => plotAt(j))
export function cropAt(i, j) {
  if (i === 7) return j % 2 === 0 && Math.floor(j / 4) % 2 === 0 ? 10 : -1
  return (i === 5 || i === 9) && j % 4 >= 2 ? 1 : 0
}

export function plotEnd(s, j) {
  return s.plotEnds?.[j] ?? s.ready[0]
}
export function ripe(i, s, t, id) {
  return plots.findIndex((_, j) => cropAt(i, j) === id && plotEnd(s, j) <= t)
}
export function gather(i, s, p) {
  if (p.z > -2.65) return
  const now = Math.floor(p.at / 1000)
  const indices = []
  for (const [j, plot] of plots.entries()) {
    const id = cropAt(i, j)
    if (id < 0 || plotEnd(s, j) > now || !nearSite(p, plot, i === 7 ? 1050 : 880)) continue
    if (s.stock[id] >= capacity(s)) continue
    indices.push(j)
  }
  if (!indices.length) return
  const product = cropAt(i, indices[0])
  return { op: product === 1 ? 6 : 0, arg: 0, product, indices }
}
export function applyCut(i, s, p) {
  const cut = gather(i, s, p)
  if (!cut || !cut.indices.some((j) => (cropAt(i, j) === 1 ? 6 : 0) === p.op) || p.arg !== 0)
    throw Error('No ripe crop here')
  const end = 2 * Math.floor((Math.floor(p.at / 1000) + (i === 7 ? regrow.apple : regrow.wheat + 1)) / 2)
  s.plotEnds ??= Array(20).fill(s.ready[0])
  for (const j of cut.indices) {
    const id = cropAt(i, j)
    if (s.stock[id] >= capacity(s)) continue
    const blossom = id === 10 && s.site & 37 & (1 << (Math.floor(j / 4) + (j % 4) / 2))
    const doubleWheat = (i === 4 || i === 6) && s.upgrades[1]
    s.stock[id] = Math.min(capacity(s), s.stock[id] + (blossom || doubleWheat ? 2 : 1))
    s.plotEnds[j] = end
  }
  s.ready[0] = end
}

// A batch from an older save still has a single deadline. New fields keep two
// 4-bit offsets per byte (seconds / 2 before ready[0], 15 means uncut).
export function readPlots(data, zone, stock, end) {
  const bytes =
    zone === 9
      ? [42, 43, 44, 45, 22, 23, 27, 28, 29, 30]
      : [65, 66, 67, 68, 69, 70, 71, 72, 23, zone === 5 ? 27 : 21]
  for (const k of bytes) if (k >= 20 && k < 32) stock[k - 20] = 0
  return plots.map((_, j) => {
    const delta = (data[bytes[j >> 1]] >> ((j % 2) * 4)) & 15
    return delta === 15 ? 0 : Math.max(0, end - 2 * delta)
  })
}
