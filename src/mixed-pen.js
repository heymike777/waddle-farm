import { capacity } from './backpack.js'
import { henSlot, cowSlot } from './economy.js'
import { penAt, resumePen, nestCount, flockSize } from './coop.js'

// The mixed farms have a smaller footprint. Their trough, laying clock,
// storage tiers and pending batches follow the same rules as Sunny Coop.
export const mixedNests = Array.from({ length: 6 }, (_, j) => ({
  x: -2.95 + (j % 3) * 0.92,
  z: j < 3 ? -0.52 : 0.39,
}))
export const eggBin = { x: -0.74, z: 1.75 }
export function dairy(s, i) {
  const j = cowSlot[i]
  return {
    amount: 3 + (s.upgrades[j] ?? 0) + 3 * (s.upgrades[j + 2] ?? 0),
    seconds: 7 - (s.upgrades[j + 1] ?? 0),
    second: !!s.upgrades[j + 2],
  }
}
function pen(s, i) {
  const j = henSlot[i]
  return {
    ...s,
    flags: 1,
    stalls: [s.feed ?? 0, s.stored ?? 0],
    upgrades: [s.upgrades[j] ?? 0, s.upgrades[j + 1] ?? 0, 0, 0, s.upgrades[j + 2] ?? 0],
  }
}
export function mixedAt(s, i, now) {
  const p = pen(s, i)
  return { ...penAt(p, now), hens: flockSize(p, 2), nests: nestCount(p), basket: p.upgrades[4] === 2 }
}
export function settleCoop(s, i, t) {
  const { feed, stored, eggs, next, pending } = mixedAt(s, i, t)
  Object.assign(s, { feed, stored, site: eggs })
  s.ready[1] = next
  if (!pending) s.jobs[0] = 0
}
export function visitCoop(s, i, op, arg) {
  if (op === 1 && !arg) {
    const n = Math.min(s.stock[0], 60 - s.feed, 600 - s.stored - (s.jobs[0] & 15) - s.feed)
    if (!n) throw Error('No feed')
    s.stock[0] -= n
    s.feed += n
  } else if (op === 12 && mixedNests[arg] && s.site & (1 << arg) && s.stock[2] < capacity(s)) {
    s.site &= ~(1 << arg)
    s.stock[2]++
  } else if (op === 13 && !arg && s.stored && s.stock[2] < capacity(s)) {
    const n = Math.min(s.stored, capacity(s) - s.stock[2])
    s.stored -= n
    s.stock[2] += n
  } else throw Error('Invalid coop contact')
}
export function restartCoop(s, i, t) {
  resumePen(pen(s, i), 2, t)
}
