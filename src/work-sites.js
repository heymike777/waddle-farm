import { capacity } from './backpack.js'
import { plotAt, regrow } from './rules.js'

// World anchors are shared by the models, tap targets, walker and local wallet.
// Keep these coordinates in sync with program/src/chapter.rs (millimetres).
const points = (pairs) => pairs.map(([x, z]) => ({ x, z }))
export const buildSites = [
  [],
  [],
  points([
    [-4.56, 2.1],
    [-4.56, -2],
    [1.55, -2.8],
    [1.57, 1.02],
    [-0.48, -2.35],
  ]),
  points([
    [-4.56, 2.1],
    [-4.56, -2],
    [-3.13, 4.6],
    [1.55, -2.8],
    [1.57, 1.02],
    [-0.48, -2.35],
  ]),
  points([
    [1.55, -2.02],
    [-0.8, -2.35],
  ]),
  points([
    [1.8, -1.05],
    [-2.85, 1.8],
    [1.8, -5.3],
  ]),
  points([
    [-2.46, 4.6],
    [-0.48, -2.48],
  ]),
  points([
    [-3.35, -2.35],
    [-1.42, -2.35],
    [1.18, -2.35],
    [-3.35, 1.4],
    [-1.42, 1.4],
    [1.18, 1.25],
  ]),
  points([
    [-4.65, -2.08],
    [-4.65, 2.06],
    [1.7, -1.75],
    [-1.52, 4.52],
    [1.6, 1.18],
  ]),
  points([
    [-0.24, 5.08],
    [-4.36, 3.54],
    [3.75, 0.22],
    [-4.57, -1.98],
  ]),
]
export const buildIcons = [
  [],
  [],
  ['🐔', '⚡', '🌾', '🥚', '🥚'],
  ['🐑', '🌿', '✂️', '🌿', '🧶', '🧶'],
  ['⚒️', '🌾'],
  ['🏠', '⚡', '🐄'],
  ['🔥', '🌾'],
  Array(6).fill('🐝'),
  ['🌾', '🐔', '🥣', '🍞', '🪙'],
  ['🥕', '🥛', '🍞', '🍯'],
]
export const secondCow = { x: 2.76, z: -5.05, size: 1.44 }
// The cow stands behind the feeding point so its muzzle reaches the player.
export const dairyCow = { x: 2.18, z: -3.1, size: 1.5 }
export const stations = points([
  [0, 0],
  [-2.1, -0.9],
  [1, -4.23],
  [0.95, -2.52],
  [-1.95, 2.15],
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
