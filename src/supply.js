import economy from './economy.json' with { type: 'json' }
import { onShift, helperSlot, shiftSeconds } from './economy.js'
import { rank, unlocked, migrateLand } from './estate.js'
import { capacity } from './backpack.js'
import { nearSite, applyCut } from './work-sites.js'
import { sale } from './rules.js'
export const { bins, couriers, storageLimits, cartLimits, supplyCosts } = economy
export const depotSites = economy.depotSites.map(([x, z]) => ({ x: x / 1000, z: z / 1000, reach: 0.59 }))
export const sitesAt = (i) => (i === 0 ? homeDepot : depotSites)
const homeDepot = [
  [-4.5, 2.4],
  [-2.65, 2.4],
  [-4.5, 4.55],
  [-2.65, 4.55],
].map(([x, z]) => ({ x, z, reach: 0.59 }))
export const source = (id) => bins.findIndex((row) => row[0] === id)
export const imports = (i) => (couriers.includes(i) ? bins[i].slice(i === 9 ? 0 : 1) : [])
export const limit = (d) => storageLimits[d.level]
export const reserve = (d) => [0, 10, limit(d)][d.policy]
export const journey = (i, id) => 3 + Math.abs(rank(i) - rank(source(id))) * 3
export function readSupply(fields, data) {
  // Reclaimed field clocks. Never treat pre-migration plot data as goods.
  const bytes = new Uint8Array(96)
  let at = 0
  if (data)
    for (const [zone, start, len] of economy.depots) {
      const pos = 486 + (zone - 2) * 88 + start
      bytes.set(data.subarray(pos, pos + len), at)
      data.fill(0, pos, pos + len)
      at += len
    }
  const view = new DataView(bytes.buffer)
  let p = 0
  for (const [i, s] of fields.entries()) {
    const flags = bytes[21 + i]
    const stock = Array(13).fill(0)
    for (const id of bins[i]) stock[id] = bytes[p++]
    const d = (s.depot = { stock, level: flags & 3, cart: (flags >> 2) & 3, policy: flags >> 4 })
    const j = couriers.indexOf(i)
    if (j >= 0) {
      const k = 31 + 10 * j
      Object.assign(d, {
        until: view.getUint32(k, true),
        arrival: view.getUint32(k + 4, true),
        id: bytes[k + 8],
        load: bytes[k + 9],
      })
    }
    if (i === 8) {
      d.times = [view.getUint32(81, true), view.getUint32(85, true)]
      d.loads = [bytes[89], bytes[90]]
      s.doubleWheat = !!(fields[4].upgrades?.[1] || fields[6].upgrades?.[1])
    }
  }
}
export function migrateSupply(p) {
  if (p.fields.length < 10 || p.supply) return
  migrateLand(p)
  readSupply(p.fields)
  const f = p.fields
  // No active processors remain at these sites. Return in-flight batches as goods.
  for (const i of [5, 6, 8, 9]) {
    const s = f[i]
    for (const [j, job] of s.jobs.entries()) {
      if (!job || (i === 6 && j === 3) || (i === 5 && j === 2)) continue
      const id = job >> 4
      s.stock[id] = Math.min(255, s.stock[id] + (job & 15))
      s.jobs[j] = 0
    }
    if (i !== 9) {
      const eggs = (s.stored || 0) + s.site.toString(2).split('1').length - 1
      f[2].stalls[1] = Math.min(65535, f[2].stalls[1] + eggs)
      s.stock[0] = Math.min(255, s.stock[0] + (s.feed || 0))
      s.site = s.feed = s.stored = 0
      for (const [j, k] of [0, 1, 4].entries())
        f[2].upgrades[k] = Math.max(f[2].upgrades[k], s.upgrades[economy.henSlot[i] + j] || 0)
    }
    if (i === 6 || i === 9)
      for (let j = 0; j < 3; j++)
        f[5].upgrades[j] = Math.max(f[5].upgrades[j], s.upgrades[economy.cowSlot[i] + j] || 0)
  }
  for (const [zone, slot, id] of [
    [5, 1, 2],
    [5, 2, 1],
    [8, 0, f[8].sales % 4 === 3 ? 2 : 6],
  ]) {
    const s = f[zone]
    s.stock[id] = Math.min(255, s.stock[id] + s.delivered[slot])
  }
  f[5].delivered.fill(0, 1)
  f[8].delivered.fill(0)
  p.supply = 1
}
export function quote(i, d, op, now) {
  if (op === 2) return supplyCosts[0][d.level]
  if (couriers.includes(i)) {
    if (op === 4 && now >= d.until) return supplyCosts[2][0]
    if (op === 5) return supplyCosts[1][d.cart]
  }
}
export function cargo(fields, i, now) {
  const d = fields[i].depot
  if (!d || now >= d.until || d.load || now < d.arrival) return
  let best
  for (const id of imports(i)) {
    const src = fields[source(id)].depot
    const n = Math.min(src.stock[id] - reserve(src), limit(d) - d.stock[id], cartLimits[d.cart])
    if (n > 0 && (!best || d.stock[id] < d.stock[best.id])) best = { id, n }
  }
  return best
}
export function needsStock(fields, i, t) {
  const d = fields[i].depot,
    id = bins[i][0]
  if (!d || d.stock[id] >= limit(d)) return false
  return (
    d.stock[id] < reserve(d) ||
    couriers.some(
      (j) =>
        imports(j).includes(id) &&
        fields[j].depot.until > t &&
        fields[j].depot.stock[id] < limit(fields[j].depot),
    )
  )
}
export function applySupply(p, a, now, sell) {
  const { zone: i, op, x, z, at } = a
  if (
    !Number.isInteger(i) ||
    !unlocked(p, i) ||
    !Number.isInteger(op) ||
    op < 0 ||
    op > 13 ||
    !Number.isSafeInteger(at) ||
    at < now * 1000 - 20000 ||
    at > now * 1000 + 2000
  )
    throw Error('Invalid supply visit')
  const s = p.fields[i],
    d = s.depot
  const check = (ok) => {
    if (!ok) throw Error('Supply unavailable')
  }
  const visit = (j) => check(nearSite(a, sitesAt(op === 6 ? source(a.id) : i)[j], 650))
  const transfer = (id, deposit, n, max) => {
    const move = deposit ? Math.min(limit(d) - d.stock[id], n) : Math.min(d.stock[id], max - n)
    if (move <= 0) return n
    d.stock[id] += deposit ? move : -move
    return n + (deposit ? -move : move)
  }
  if (op <= 5) {
    visit(op)
    const elapsed = at - (s.position.at || 0)
    check(
      p.active === i &&
        elapsed >= 0 &&
        nearSite(a, s.position, Math.floor(Math.min(20000, elapsed) * 6.25) + 30),
    )
    s.position = { x, z, at }
    if (op <= 1) {
      for (const id of bins[i]) {
        if (i < 2) s.inventory = transfer(id, !op, s.inventory, capacity(s))
        else s.stock[id] = transfer(id, !op, s.stock[id], capacity(s))
      }
    } else if (op === 3) d.policy = (d.policy + 1) % 3
    else {
      const cost = quote(i, d, op, now)
      check(cost && s.coins >= cost)
      s.coins -= cost
      if (op === 2) d.level++
      if (op === 5) d.cart++
      if (op === 4) d.until = now + shiftSeconds
    }
  } else if (op <= 7) {
    check(couriers.includes(i))
    if (op === 6) {
      const request = cargo(p.fields, i, now)
      check(request && request.id === a.id)
      visit(0)
      d.id = request.id
      d.load = request.n
      p.fields[source(d.id)].depot.stock[d.id] -= d.load
      d.arrival = now + journey(i, d.id)
    } else {
      visit(1)
      check(d.load > 0 && now >= d.arrival)
      d.load = transfer(d.id, true, d.load, 0)
      if (!d.load) d.arrival = now + journey(i, d.id)
    }
  } else if (op <= 9) {
    const store = op === 8
    visit(store ? 0 : 1)
    if (i < 2) {
      check(store && onShift(s, 0, now) && s.hand)
      s.hand.cargo = transfer(bins[i][0], true, s.hand.cargo, 0)
    } else if (i === 2 || i === 3) {
      const r = Number(store)
      check(onShift(s, i + r, now) && (store || i === 2) && now >= s.handTimes[r] + 2)
      s.jobs[r + 1] = transfer(store ? i : 0, store, s.jobs[r + 1], 6)
      s.handTimes[r] = now
    } else {
      const h = s.assistant
      check(h && onShift(s, helperSlot[i], now) && now >= h.at + 2)
      for (const id of store ? [bins[i][0]] : imports(i)) h.stock[id] = transfer(id, store, h.stock[id], 10)
      h.at = now
    }
  } else {
    const r = Number(op >= 12)
    check(i === 8 && onShift(s, r * 4, now) && s.flags & (1 << (r * 4)) && now >= d.times[r] + 2)
    d.times[r] = now
    if (op === 11 || op === 12) {
      visit(r)
      if (r) {
        const n = Math.max(0, Math.min(10 - d.loads[r], d.stock[0] - reserve(d)))
        d.stock[0] -= n
        d.loads[r] += n
      } else d.loads[r] = transfer(0, true, d.loads[r], 0)
    } else {
      const worker = { ...s, bag: 0, stock: [d.loads[r], ...Array(11).fill(0)] }
      if (r) {
        check(nearSite(a, sale, 930) && d.loads[r])
        sell(worker, i, 0)
      } else applyCut(i, worker, { ...a, op: 0, arg: 0, at: now * 1000 })
      d.loads[r] = worker.stock[0]
      Object.assign(s, worker, { bag: s.bag, stock: s.stock })
    }
  }
}
