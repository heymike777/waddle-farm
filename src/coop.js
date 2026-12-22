import { capacity } from './backpack.js'
import { plotAt, regrow, sale } from './rules.js'

export const feeder = { x: -2.32, z: -1.84 }
export const nests = Array.from({ length: 6 }, (_, j) => ({
  x: -2.35 + (j % 3) * 1.32,
  z: j < 3 ? 0.55 : 1.88,
}))
// These coordinates and the two spare stall words match Stage::pen.
export const pastureRows = [-3.32, -4.15].map((z) => [-5.06, -4.24].map((x) => ({ x, z })))
const plots = Array.from({ length: 20 }, (_, j) => plotAt(j))
const fields = [plots, plots.concat(pastureRows[0]), plots.concat(...pastureRows)]
export const penPlots = (s, zone) => (zone === 3 ? fields[s.upgrades[1]] : [])
export const flockSize = (s, zone) => (zone === 3 ? 3 : 2) + s.upgrades[0]
export const cycleSeconds = (s, zone) => (zone === 3 ? 8 - s.upgrades[1] - s.upgrades[2] : 6 - s.upgrades[1])
const mm = (x) => Math.round(1000 * x)
const near = (a, b, r) => (mm(a.x) - mm(b.x)) ** 2 + (mm(a.z) - mm(b.z)) ** 2 <= r * r
export const basket = { x: -1.2, z: 3.73 }
// Horizontal capsule matching the oval rim plus the character footprint.
// A small margin allows a pickup without stepping into the solid basket.
export const basketBody = {
  a: { x: basket.x - 0.36, z: basket.z },
  b: { x: basket.x + 0.36, z: basket.z },
  radius: 1.18,
}
export function atBasket(p) {
  const x = Math.max(basketBody.a.x, Math.min(basketBody.b.x, p.x))
  return near(p, { x, z: basket.z }, 1240)
}
export const feedLimit = 60
export const basketLimit = 600
// The two slots immediately after the workers used to be unused in each pen.
export const storageLevel = (s, zone) => s.upgrades[zone + 2] ?? 0
export const nestCount = (s) => (storageLevel(s, 2) ? 6 : 3)
export const woolCapacity = [16, 48, basketLimit]
export const hasBasket = (s, zone) => storageLevel(s, zone) === 2 || (zone === 2 && s.stalls[1] > 0)

// Older saves can have products beyond their new limit. They stay collectible.
// An unfinished sheep batch always needs room for the entire flock.
function space(s, zone, eggs, stored) {
  const level = storageLevel(s, zone)
  if (zone === 3) return Math.max(0, Math.floor((woolCapacity[level] - stored) / flockSize(s, zone)))
  let slots = level === 2 ? basketLimit - stored : 0
  for (let j = 0; j < nestCount(s); j++) if (!(eggs & (1 << j))) slots++
  return slots
}

export function resumePen(s, zone, now) {
  if (!space(s, zone, s.site, s.stalls[1]) && !s.jobs[0]) s.ready[1] = 0
  else if (!s.ready[1] && s.stalls[0]) s.ready[1] = now + cycleSeconds(s, zone)
}

export const eggOrder = (s) => 2 + (s.sales % 3)
const legacyCarrots = (s) => (!s.flags && s.sales % 3 === 2 ? s.delivered[0] : 0)
export const eggsDue = (s) => eggOrder(s) - (legacyCarrots(s) ? 0 : s.delivered[0])

export function eggLabel(line, clock) {
  const buyer = line.bubble(clock)
  const sales = line.sales - Number(buyer !== line.front())
  return eggOrder({ sales }) - buyer.received || '✓'
}

// Keep the 88-byte save. In pen format 2, each plot expires 0–31 seconds
// before ready[0]. Six 5-bit offsets fit per word, the last six in stalls[2..3].
// Older saves have a single deadline for all cut plots.
function plotEnd(s, j) {
  if (s.flags !== 2) return s.ready[0]
  const word = j < 18 ? s.ready[2 + Math.floor(j / 6)] : s.stalls[2] | (s.stalls[3] << 16)
  return s.ready[0] - ((word >>> (5 * (j % 6))) & 31)
}

function cutPlots(s, now) {
  if (s.ready[0] <= now) return 0
  let cut = s.extra
  for (let j = 0; j < fields[2].length; j++) if (cut & (1 << j) && plotEnd(s, j) <= now) cut &= ~(1 << j)
  return cut
}

function saveCut(s, cut, end) {
  end = Math.max(end, s.ready[0])
  const words = [0, 0, 0, 0]
  for (let j = 0; j < fields[2].length; j++)
    if (cut & (1 << j)) words[Math.floor(j / 6)] |= (end - plotEnd(s, j)) << (5 * (j % 6))
  s.ready[0] = end
  s.ready[2] = words[0]
  s.ready[3] = words[1]
  s.ready[4] = words[2]
  s.stalls[2] = words[3] & 65535
  s.stalls[3] = words[3] >>> 16
  s.flags = 2
  s.extra = cut
}

// Project the last confirmed state to this second. No idle transactions.
// Both pens use extra for cut plots and stalls for feed and stored output.
export function penAt(s, now, zone = 2) {
  const sheep = zone === 3
  let feed = s.stalls[0] + (sheep ? 0 : legacyCarrots(s))
  let eggs = s.site
  let stored = s.stalls[1]
  let next = s.ready[1]
  let pending = s.jobs[0] & 15
  const delay = cycleSeconds(s, zone)
  // A legacy full pen paused its clock. Resume from its last confirmed visit.
  if (!next && feed && space(s, zone, eggs, stored))
    next = (!sheep && eggs === 63 ? Math.floor(s.position.at / 1000) || now : now) + delay
  if (next && now >= next) {
    // Settle all elapsed cycles in constant time, including prepaid legacy jobs.
    const cycles = 1 + Math.floor((now - next) / delay)
    const capacity = space(s, zone, eggs, stored + (sheep ? pending : 0))
    const used = Math.min(
      feed,
      Math.max(0, capacity - (sheep ? 0 : pending)),
      (cycles - Number(!!pending)) * (sheep ? 1 : flockSize(s, zone)),
    )
    feed -= used
    let amount = pending + used * (sheep ? flockSize(s, zone) : 1)
    pending = 0
    for (let j = 0; !sheep && j < nestCount(s) && amount; j++) {
      if (eggs & (1 << j)) continue
      eggs |= 1 << j
      amount--
    }
    stored += amount
    next = feed ? next + cycles * delay : 0
  }
  const full = !space(s, zone, eggs, stored)
  if (full && !pending) next = 0
  // At the last tier every accepted portion has guaranteed storage.
  // A portion feeds the whole flock. Reserve for up to eight sheep after upgrades.
  const room = Math.min(feedLimit, Math.floor((basketLimit - stored - pending) / (sheep ? 8 : 1))) - feed
  return {
    feed,
    full,
    eggs,
    stored,
    room,
    next,
    delay,
    pending,
    cut: cutPlots(s, now),
  }
}

function harvestMask(s, player, cut, zone) {
  let mask = 0
  for (const [j, p] of penPlots(s, zone).entries()) {
    if (!(cut & (1 << j)) && near(player, p, zone === 3 ? 680 : 950)) mask |= 1 << j
  }
  return mask
}

export function contact(s, player, now, zone = 2) {
  const { room, stored, eggs, cut } = penAt(s, now, zone)
  if (s.stock[zone] && near(player, sale, 975)) return { op: 7, arg: 0 }
  if (room > 0 && (s.stock[0] || (zone === 2 && s.stock[1])) && near(player, feeder, 870))
    return { op: 1, arg: 0 }
  if (s.stock[zone] < capacity(s)) {
    if (stored && atBasket(player)) return { op: 13, arg: 0, product: zone }
    if (zone === 2) {
      const j = nests.findIndex((p, k) => eggs & (1 << k) && near(player, p, 605))
      if (j >= 0) return { op: 12, arg: j, product: 2 }
    }
  }
  if (s.stock[0] < capacity(s) && player.z < -2.6 && harvestMask(s, player, cut, zone))
    return { op: 0, arg: 0, product: 0 }
}

// Local test wallet only. The Devnet program independently checks each contact.
export function penVisit(s, action, zone = 2, hand = false) {
  const { op, arg, x, z, at } = action
  const now = Math.floor(at / 1000)
  const { feed, eggs, stored, room, next, pending, cut } = penAt(s, now, zone)
  if (op !== 8) {
    const expected = contact(s, action, now, zone)
    if (expected?.op !== op || expected.arg !== arg) throw Error('Invalid pen contact')
    if (!hand) s.position = { x, z, at }
  }
  if (zone === 2 && legacyCarrots(s)) s.delivered[0] = 0
  s.flags ||= 1
  s.site = eggs
  s.stalls[0] = feed
  s.stalls[1] = stored
  s.ready[1] = next
  if (!pending) s.jobs[0] = 0
  if (op === 0) {
    const mask = harvestMask(s, action, cut, zone)
    saveCut(s, cut, Math.ceil(at / 1000) + (zone === 3 ? regrow.grass : regrow.wheat))
    for (let j = 0; j < penPlots(s, zone).length && s.stock[0] < capacity(s); j++) {
      if (!(mask & (1 << j))) continue
      s.extra |= 1 << j
      s.stock[0]++
    }
  } else if (op === 1) {
    for (const id of zone === 3 ? [0] : [0, 1]) {
      const n = Math.min(feed + room - s.stalls[0], s.stock[id])
      s.stalls[0] += n
      s.stock[id] -= n
    }
  } else if (op === 12) {
    s.site &= ~(1 << arg)
    s.stock[zone]++
  } else if (op === 13) {
    const n = Math.min((hand ? 6 : capacity(s)) - s.stock[zone], stored)
    s.stock[zone] += n
    s.stalls[1] -= n
  }
  resumePen(s, zone, now)
}
