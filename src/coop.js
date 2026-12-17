import { plotAt, sale } from './rules.js'

export const feeder = { x: -2.32, z: -1.84 }
export const nests = Array.from({ length: 6 }, (_, j) => ({
  x: -2.35 + (j % 3) * 1.32,
  z: j < 3 ? 0.55 : 1.88,
}))
const wheat = Array.from({ length: 20 }, (_, j) => plotAt(j))
const mm = (x) => Math.round(1000 * x)
const near = (a, b, r) => (mm(a.x) - mm(b.x)) ** 2 + (mm(a.z) - mm(b.z)) ** 2 <= r * r
export const feedLimit = 18
export const eggOrder = (s) => 2 + (s.sales % 3)
const legacyCarrots = (s) => (!s.flags && s.sales % 3 === 2 ? s.delivered[0] : 0)
export const eggsDue = (s) => eggOrder(s) - (legacyCarrots(s) ? 0 : s.delivered[0])

// Project the last confirmed state to this second. No idle transactions.
// Sunny Coop reuses extra for cut stalks, site for occupied nests and stalls[0] for grain.
export function coopAt(s, now) {
  let feed = s.stalls[0] + legacyCarrots(s)
  let eggs = s.site
  let next = s.ready[1]
  let pending = s.jobs[0] & 15
  const delay = 6 - s.upgrades[1]
  if (!next && feed && eggs !== 63) next = now + delay
  while (next && now >= next && eggs !== 63) {
    // Honour the old in-progress batch, which was paid for before the update.
    let amount = pending || Math.min(feed, 2 + s.upgrades[0])
    for (let j = 0; j < 6 && amount; j++) {
      if (eggs & (1 << j)) continue
      eggs |= 1 << j
      amount--
      if (pending) pending--
      else feed--
    }
    next = feed && eggs !== 63 ? next + delay : 0
  }
  return { feed, eggs, next, delay, pending, cut: s.ready[0] > now ? s.extra : 0 }
}

export function harvestMask(player, cut) {
  let mask = 0
  for (const [j, p] of wheat.entries()) {
    if (!(cut & (1 << j)) && near(player, p, 950)) mask |= 1 << j
  }
  return mask
}

export function contact(s, player, now) {
  const { feed, eggs, cut } = coopAt(s, now)
  if (s.stock[2] && near(player, sale, 975)) return { op: 7, arg: 0 }
  if (feed < feedLimit && (s.stock[0] || s.stock[1]) && near(player, feeder, 870)) return { op: 1, arg: 0 }
  if (s.stock[2] < 255) {
    const j = nests.findIndex((p, k) => eggs & (1 << k) && near(player, p, 605))
    if (j >= 0) return { op: 12, arg: j, product: 2 }
  }
  if (s.stock[0] < 255 && player.z < -2.6 && harvestMask(player, cut)) return { op: 0, arg: 0, product: 0 }
}

// Local test wallet only. The Devnet program independently checks each contact.
export function coopVisit(s, action) {
  const { op, arg, x, z, at } = action
  const now = Math.floor(at / 1000)
  const { feed, eggs, next, delay, pending, cut } = coopAt(s, now)
  if (op !== 8) {
    const expected = contact(s, action, now)
    if (expected?.op !== op || expected.arg !== arg) throw Error('Invalid coop contact')
    s.position = { x, z, at }
  }
  if (legacyCarrots(s)) s.delivered[0] = 0
  s.flags = 1
  s.site = eggs
  s.stalls[0] = feed
  s.ready[1] = next
  if (!pending) s.jobs[0] = 0
  if (op === 0) {
    const mask = harvestMask(action, cut)
    if (now >= s.ready[0]) s.ready[0] = now + 6
    s.extra = cut
    for (let j = 0; j < 20 && s.stock[0] < 255; j++) {
      if (!(mask & (1 << j))) continue
      s.extra |= 1 << j
      s.stock[0]++
    }
  } else if (op === 1) {
    for (const id of [0, 1]) {
      const n = Math.min(feedLimit - s.stalls[0], s.stock[id])
      s.stalls[0] += n
      s.stock[id] -= n
    }
  } else if (op === 12) {
    s.site &= ~(1 << arg)
    s.stock[2]++
  }
  if (!s.ready[1] && s.stalls[0] && s.site !== 63) s.ready[1] = now + delay
}
