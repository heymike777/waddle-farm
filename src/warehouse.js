import economy from './economy.json' with { type: 'json' }
import { capacity, backpackContents } from './backpack.js'
import { unlocked } from './estate.js'
import { nearSite } from './work-sites.js'

// Coordinates in the hall are independent of the farm where the player entered.
const { doors, shelves, warehousePads, bins, storageLimits, supplyCosts, sharedProducts } = economy
const point = ([x, z]) => ({ x: x / 1000, z: z / 1000 })
export const entrances = new Map(doors.map(([zone, x, z]) => [zone, point([x, z])]))
export const shelfZone = (id) => shelves.find(([item]) => item === id)?.[1]
export const modes = ['Share stock', 'Keep 10', 'Keep all', 'Mixed rules']
export const rules = [
  'Couriers can take all available stock',
  'Couriers leave 10 of each product',
  'Couriers cannot take stock',
  'Previous rules apply by product',
]
export const hallPads = [
  ...shelves.flatMap(([id, zone, x, z]) =>
    [17, 18].map((op) => ({
      id,
      zone,
      op,
      ...point([x + (op === 17 ? -1050 : 1050), z]),
    })),
  ),
  ...warehousePads.map((p, k) => ({ op: 19 + k, id: 0, ...point(p) })),
]
export const hallExit = { x: 0, z: 7.65 }
export const extraGoods = [7, 8, 9, 13]
export function unifyCapacity(fields) {
  const best = Math.max(...fields.map((f) => f.depot.level))
  for (const f of fields) f.depot.level = best
}
export function warehouseState(fields) {
  const level = Math.max(...fields.map((f) => f.depot.level))
  const policy = fields.every((f) => f.depot.policy === fields[0].depot.policy) ? fields[0].depot.policy : 3
  const stock = Array(14).fill(0)
  const delivered = Array(14).fill(0)
  for (const [id, zone] of shelves) {
    stock[id] = fields[zone].depot.stock[id] ?? 0
    for (const [i, list] of bins.entries())
      if (i !== zone && list.includes(id)) delivered[id] += fields[i].depot.stock[id]
  }
  return {
    level,
    policy,
    stock,
    delivered,
    limit: storageLimits[level],
    next: storageLimits[level + 1],
    cost: supplyCosts[0][level],
  }
}

// A shared shelf is the producer's output bin. Delivered materials are in
// separate station buffers, still available to the production workers.
export function applyWarehouse(p, a) {
  const { zone, op, id, at, inside } = a
  const door = entrances.get(zone)
  const pad = hallPads.find((q) => q.op === (op === 21 ? 18 : op) && q.id === id)
  const field = p.fields[zone]
  const last = field.position.at || 0
  if (
    !door ||
    zone !== p.active ||
    !pad ||
    !inside ||
    !nearSite(a, door, 700) ||
    !nearSite(inside, pad, 700) ||
    at < last ||
    !nearSite(a, field.position, Math.floor(Math.min(20000, at - last) * 6.25) + 30)
  )
    throw Error('Invalid warehouse visit')
  const w = warehouseState(p.fields)
  if (op === 19) {
    if (!w.cost || field.coins < w.cost) throw Error('Storage unavailable')
    field.coins -= w.cost
    for (const f of p.fields) f.depot.level = w.level + 1
  } else if (op === 20) {
    const next = w.policy === 3 ? 2 : (w.policy + 1) % 3
    for (const f of p.fields) f.depot.policy = next
  } else {
    if (!unlocked(p, pad.zone)) throw Error('Shelf locked')
    const bin = p.fields[pad.zone].depot.stock
    const total = backpackContents(p.fields, zone)[id]
    const slot = id === 13 ? 0 : id
    if (op === 17) {
      let remaining = Math.min(Math.max(0, w.limit - w.stock[id]), total)
      const zones = sharedProducts[id]?.length ? sharedProducts[id] : [pad.zone]
      bin[id] = w.stock[id] + remaining
      for (const z of zones) {
        const f = p.fields[z]
        const moved = Math.min(remaining, z < 2 ? f.inventory : f.stock[slot])
        if (z < 2) f.inventory -= moved
        else f.stock[slot] -= moved
        remaining -= moved
        if (!remaining) break
      }
    } else {
      const room = Math.max(0, capacity(field) - total)
      const dest = p.fields[pad.zone]
      const withdraw =
        op === 18 ? [pad.zone] : bins.flatMap((list, i) => (i !== pad.zone && list.includes(id) ? [i] : []))
      let moved = 0
      for (const z of withdraw) {
        const stock = p.fields[z].depot.stock
        const n = Math.min(room - moved, stock[id] ?? 0)
        stock[id] = (stock[id] ?? 0) - n
        moved += n
      }
      if (pad.zone < 2) dest.inventory += moved
      else dest.stock[slot] += moved
    }
  }
  field.position = { x: a.x, z: a.z, at }
}
