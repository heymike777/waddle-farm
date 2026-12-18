import { shareGoods } from './backpack.js'
import { bag, land, gardenHire, onShift } from './economy.js'
// Neighbouring zones use local coordinates for interaction with the program.
// The camera and player cross the shared lane without a page load.
export const span = 12
export const bagPrices = bag
export const pads = [
  { x: 13.45, z: -0.66, name: 'Bag' },
  { x: 1.45, z: -2.72, name: 'Hire' },
]
export function joinEstate(fields, active) {
  const total = fields.reduce((n, f) => n + f.coins, 0)
  fields.forEach((f, i) => {
    f.coins = i === active ? total : 0
  })
  let bag = 0
  for (const [i, f] of fields.slice(0, 2).entries()) {
    if (f.bag === undefined) {
      f.bag = Math.min(3, Math.floor(f.sales / 3))
      f.mixedSales = i ? f.sales : 0
    }
    bag = Math.max(bag, f.bag)
  }
  for (const f of fields) f.bag = bag
  shareGoods(fields, active)
}
export const landCost = (plot) => land[plot]
export const landPad = { x: -4.72, z: 0.34 }
export function onLandPad({ x, z }) {
  return Math.abs(x - landPad.x) <= 0.72 && Math.abs(z - landPad.z) <= 0.63
}
// Only for pre-ledger saves. Earning a star later never buys land.
export function legacyFrontier(active, stars) {
  while (active + 1 < (stars?.length ?? 0) && stars[active] & 1) active++
  return active
}
export function unlocked(state, i) {
  return i === 0 || (i > 0 && !!state?.fields[i] && i <= state.frontier)
}
export function padPrice(s, i, zone = s.active ?? 0, now) {
  if (i) return onShift(s, 0, now) ? 0 : gardenHire[zone]
  return zone === 0 ? (bagPrices[s.bag] ?? 0) : 0
}
