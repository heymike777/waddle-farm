import economy from './economy.json' with { type: 'json' }
import { onShift, helperSlot, shiftSeconds } from './economy.js'
import { rank, unlocked, migrateLand } from './estate.js'
import { capacity } from './backpack.js'
import { nearSite, applyCut } from './work-sites.js'
import { recipes, dairyInputs, orderFor } from './chapter.js'
import { applyWarehouse, extraGoods, shelfZone, unifyCapacity } from './warehouse.js'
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

// The ledger still chooses the recipe and validates every load. Give priority
// to the first cart back, deferring surplus trips above one starter cart of stock.
export function dispatchOrder(carts, fields, now) {
  for (const c of carts) {
    const field = fields[c.i]
    const d = field.depot
    c.arrival = (c.second ? d.second : d)?.arrival ?? 0
    c.request = cargo(fields, c.i, now, c.second)
    c.surplus = false
    if (!c.request) continue
    const { id } = c.request
    const other = c.second ? d : d.second
    const incoming = other?.id === id ? other.load : 0
    const have = d.stock[id] + incoming + (field.assistant?.stock[id] ?? 0)
    c.surplus = have > cartLimits[0]
    // Keep a cart available for the missing half of the dairy recipe. A trip
    // for surplus carrots can otherwise miss several successive wheat cuts.
    if (c.i === 5 && c.second && c.surplus && other.until > now) {
      const [missing, count] = dairyInputs.find(([item]) => item !== id)
      const competing = couriers.some((zone) => {
        if (zone === c.i || !imports(zone).includes(missing)) return false
        const dest = fields[zone].depot
        return dest.until > now || dest.second?.until > now
      })
      if (competing && d.stock[missing] + (field.assistant?.stock[missing] ?? 0) < count)
        c.request = undefined
    }
  }
  return carts.sort((a, b) => Number(a.surplus) - Number(b.surplus) || a.arrival - b.arrival)
}

export function readSupply(fields, data) {
  // Reclaimed field clocks. Never treat pre-migration plot data as goods.
  const bytes = new Uint8Array(148)
  let at = 0
  if (data)
    for (const [zone, start, len] of [...economy.depots, ...economy.secondRoutes, economy.warehouseSlots]) {
      const pos = 486 + (zone - 2) * 88 + start
      bytes.set(data.subarray(pos, pos + len), at)
      data.fill(0, pos, pos + len)
      at += len
    }
  // The original 96-byte layout reserved byte 91. Ignore obsolete clocks until the first new write.
  if (!bytes[91]) bytes.fill(0, 92)
  if (bytes[91] !== 2) bytes.fill(0, 144)
  const view = new DataView(bytes.buffer)
  const routeAt = (k) => ({
    until: view.getUint32(k, true),
    arrival: view.getUint32(k + 4, true),
    id: bytes[k + 8],
    load: bytes[k + 9],
  })
  let p = 0
  for (const [i, s] of fields.entries()) {
    const flags = bytes[21 + i]
    const stock = Array(14).fill(0)
    for (const id of bins[i]) stock[id] = bytes[p++]
    for (const [j, id] of extraGoods.entries()) if (shelfZone(id) === i) stock[id] = bytes[144 + j]
    const d = (s.depot = { stock, level: flags & 3, cart: (flags >> 2) & 3, policy: flags >> 4 })
    const j = couriers.indexOf(i)
    if (j >= 0) {
      Object.assign(d, routeAt(31 + 10 * j))
      d.second = routeAt(92 + 10 * j)
    }
    if (i === 8) {
      d.times = [view.getUint32(81, true), view.getUint32(85, true)]
      d.loads = [bytes[89], bytes[90]]
      s.doubleWheat = !!(fields[4].upgrades?.[1] || fields[6].upgrades?.[1])
    }
  }
  unifyCapacity(fields)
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
// The cap pad offers one vacant shift per visit. Existing saves have only the first cart.
export const hireOp = (d, now) => (d.until > now ? 14 : 4)
export function quote(i, d, op, now) {
  if (op === 2) return supplyCosts[0][d.level]
  if (couriers.includes(i)) {
    if (op === 4 && now >= d.until) return supplyCosts[2][0]
    if (op === 14 && d.until > now && now >= (d.second?.until ?? 0)) return supplyCosts[2][1]
    if (op === 5) return supplyCosts[1][d.cart]
  }
}
function demand(i, s, id, index) {
  if (i === 9) return orderFor(i, s, index)[0]?.[1] ?? 0
  if (i === 2 || i === 4) return i === 2 ? 1 : 3
  const recipe = i === 5 ? dairyInputs : recipes[s.sales % 4]
  return recipe.find(([item]) => item === id)?.[1] ?? 0
}
// Compare complete batches of coverage, including goods held by the local worker
// and the other cart. An idle bakery cart can prefetch for a later order.
export function cargo(fields, i, now, second = false) {
  const s = fields[i],
    d = s.depot
  const cart = second ? d?.second : d
  if (!cart || now >= cart.until || cart.load || now < cart.arrival) return
  const other = second ? d : d.second
  let best, weight, stocked
  for (const [j, id] of imports(i).entries()) {
    const src = fields[source(id)].depot
    const here = d.stock[id] + (other?.id === id ? other.load : 0)
    const n = Math.min(src.stock[id] - reserve(src), limit(d) - here, cartLimits[d.cart])
    if (n <= 0) continue
    const need = demand(i, s, id, j)
    const have = here + (s.assistant?.stock[id] ?? 0)
    if (
      !best ||
      (need && !weight) ||
      (need && weight && have * weight < stocked * need) ||
      (!need && !weight && have < stocked)
    ) {
      best = { id, n }
      weight = need
      stocked = have
    }
  }
  return best
}
// Set aside a starter cart of wheat per route, or a batch of processed goods
// (the largest flour recipe takes three). Count both carts' loads in transit.
// Larger shelves should not drain a supplier's stall just because there is room.
export function needsStock(fields, i, t) {
  const d = fields[i].depot,
    id = bins[i][0]
  if (!d || d.stock[id] >= limit(d)) return false
  let target = reserve(d)
  if (d.stock[id] < target) return true
  for (const j of couriers) {
    if (!imports(j).includes(id)) continue
    const dest = fields[j].depot
    if (dest.until <= t && !(dest.second?.until > t)) continue
    const incoming = (dest.id === id ? dest.load : 0) + (dest.second?.id === id ? dest.second.load : 0)
    const wanted = i === 8 ? cartLimits[0] : 3
    target += Math.max(0, wanted - dest.stock[id] - incoming)
    if (d.stock[id] < target) return true
  }
  return false
}
// A reserve limits what carts may take. It isn't a standing harvest order.
// Stage at most one trip per live cart, including incoming goods in the space check.
export function gardenRequest(fields, i, now) {
  const d = fields[i].depot
  const id = bins[i][0]
  if (!d || d.policy === 2 || d.stock[id] >= limit(d)) return
  let requested = 0
  for (const zone of couriers) {
    if (!imports(zone).includes(id)) continue
    const dest = fields[zone].depot
    const carts = [dest, dest.second].filter(Boolean)
    const incoming = carts.reduce((n, c) => n + (c.id === id ? c.load : 0), 0)
    const trips = carts.filter((c) => c.until > now).length
    const space = limit(dest) - dest.stock[id] - incoming
    requested += Math.min(Math.max(0, space), trips * cartLimits[dest.cart])
  }
  if (!requested) return
  const amount = Math.min(limit(d), reserve(d) + requested) - d.stock[id]
  if (amount > 0) return { amount, point: sitesAt(i)[0] }
}
export function applySupply(p, a, now, sell) {
  const { zone: i, x, z, at } = a
  const second = a.op >= 14 && a.op <= 16
  const op = second ? [4, 6, 7][a.op - 14] : a.op
  if (
    !Number.isInteger(i) ||
    !unlocked(p, i) ||
    !Number.isInteger(a.op) ||
    !Number.isInteger(op) ||
    op < 0 ||
    op > 21 ||
    !Number.isSafeInteger(at) ||
    at < now * 1000 - 20000 ||
    at > now * 1000 + 2000
  )
    throw Error('Invalid supply visit')
  unifyCapacity(p.fields)
  if (op >= 17) return applyWarehouse(p, a)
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
      const cost = quote(i, d, a.op, now)
      check(cost && s.coins >= cost)
      s.coins -= cost
      if (op === 2) d.level++
      if (op === 5) d.cart++
      if (op === 4) {
        if (second) d.second ??= { arrival: 0, load: 0, id: 0 }
        const cart = second ? d.second : d
        cart.until = now + shiftSeconds
      }
    }
  } else if (op <= 7) {
    const cart = second ? d.second : d
    check(couriers.includes(i) && cart)
    if (op === 6) {
      const request = cargo(p.fields, i, now, second)
      check(request && request.id === a.id)
      visit(0)
      cart.id = request.id
      cart.load = request.n
      p.fields[source(cart.id)].depot.stock[cart.id] -= cart.load
      cart.arrival = now + journey(i, cart.id)
    } else {
      visit(1)
      check(cart.load > 0 && now >= cart.arrival)
      cart.load = transfer(cart.id, true, cart.load, 0)
      if (!cart.load) cart.arrival = now + journey(i, cart.id)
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
