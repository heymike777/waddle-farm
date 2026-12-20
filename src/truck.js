import economy from './economy.json' with { type: 'json' }
import { backpackContents } from './backpack.js'

export const { truckGoods, truckLoads, truckRates, truckBonus } = economy
export const dock = { x: economy.truckPad[0] / 1000, z: economy.truckPad[1] / 1000 }
export const truckDay = (ms) => Math.floor(ms / 86400000)
const week = (day) => Math.floor((day + 3) / 7)

export function readTruck(view) {
  // The carrot garden never had mixed sales. Its unused word extends
  // the original four-bit counters with three high bits each and two flags.
  const high = view.getUint32(157, true)
  return {
    completed: view.getUint16(183, true),
    day: view.getUint16(373, true),
    score: view.getUint16(375, true),
    loaded: truckGoods.map((_, i) => {
      const low = (view.getUint8(377 + (i >> 1)) >> (4 * (i % 2))) & 15
      return low | (((high >>> (3 * i)) & 7) << 4)
    }),
    ...(high & 0x80000000 ? { bonusPaid: !!(high & 0x40000000) } : {}),
    previous: view.getUint16(382, true),
    total: view.getUint32(225, true),
  }
}

export function shipment(stored, day) {
  const age = stored ? week(day) - week(stored.day) : Infinity
  const loaded = stored?.day === day ? stored.loaded.slice() : truckGoods.map(() => 0)
  const limits = truckLoads[day % truckLoads.length]
  const legacy = economy.legacyTruckLoads[day % economy.legacyTruckLoads.length]
  const bonusPaid = stored?.day === day && (stored.bonusPaid ?? legacy.every((n, i) => n === loaded[i]))
  return {
    day,
    limits,
    loaded,
    bonusPaid,
    full: limits.every((n, i) => n === loaded[i]),
    score: age === 0 ? stored.score : 0,
    previous: age === 1 ? stored.score : age === 0 ? stored.previous : 0,
    completed: stored?.completed ?? 0,
    total: stored?.total ?? 0,
  }
}
export function cargoDue(trip, counts) {
  return truckGoods.map((id, i) => Math.min(counts[id], trip.limits[i] - trip.loaded[i]))
}

export class TruckDeliveryError extends Error {}

export function canUnloadAt(garden, { x, z, at }) {
  const last = garden.position.at ?? 0
  return (
    Number.isSafeInteger(at) &&
    at >= Math.max(last, garden.hand?.at ?? 0) &&
    Math.hypot(x - dock.x, z - dock.z) <= 0.78 &&
    Math.hypot(x - garden.position.x, z - garden.position.z) <= (at - last) * 0.00625 + 0.03
  )
}

export function unload(profile, action, now) {
  const { fields, active } = profile
  const garden = fields[0]
  const { x, z, at, day } = action
  const today = truckDay(now)
  if (active !== 0 || at < now - 20000 || at > now + 2000 || !canUnloadAt(garden, action))
    throw new TruckDeliveryError('Invalid delivery')
  if (day === today - 1 && now % 86400000 < 20000) return
  if (day !== today || profile.truck?.day > day) throw new TruckDeliveryError('Wrong truck')
  const trip = shipment(profile.truck, day)
  const moved = cargoDue(trip, backpackContents(fields, active))
  let earned = 0
  for (const [i, id] of truckGoods.entries()) {
    let n = moved[i]
    if (!n) continue
    trip.loaded[i] += n
    earned += n * truckRates[i]
    if (id === 1 || id === 12) fields[Number(id === 12)].inventory -= n
    else
      for (const zone of id === 3 ? [3] : id === 10 ? [7] : economy.sharedProducts[id]) {
        const goods = fields[zone].stock
        const take = Math.min(n, goods[id])
        goods[id] -= take
        n -= take
      }
  }
  if (!earned) throw new TruckDeliveryError('Nothing to load')
  const full = trip.limits.every((n, i) => n === trip.loaded[i])
  if (full && !trip.bonusPaid) earned += truckBonus
  const { score, previous, total, loaded } = trip
  profile.truck = {
    day,
    completed: Math.min(65535, trip.completed + Number(full && !trip.bonusPaid)),
    score: score + earned,
    previous,
    total: total + earned,
    loaded,
    bonusPaid: trip.bonusPaid || full,
  }
  garden.position = { x, z, at }
}
export function rankFarms(rows, day, lastWeek = false) {
  const latest = new Map()
  for (const row of rows) {
    if ((latest.get(row.wallet)?.rev ?? -1) < row.rev) latest.set(row.wallet, row)
  }
  const scores = Array.from(latest.values(), ({ wallet, truck }) => ({
    wallet,
    points: shipment(truck, day)[lastWeek ? 'previous' : 'score'],
  }))
    .filter((row) => row.points > 0)
    .sort((a, b) => b.points - a.points || a.wallet.localeCompare(b.wallet))
  scores.forEach((s, i) => (s.rank = i && scores[i - 1].points === s.points ? scores[i - 1].rank : i + 1))
  return scores
}
