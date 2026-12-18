import economy from './economy.json' with { type: 'json' }
export const {
  shiftSeconds,
  henSlot,
  cowSlot,
  helperSlot,
  buildSites: padLocations,
  land,
  bag,
  bagStep,
  gardenHire,
  products,
  orderMultiplier,
  orderBonus,
  festivalPrices,
  roundBonus,
  upgrades: costs,
} = economy
export const shiftLabel = shiftSeconds / 60 + ' min'
export function isHire(zone, slot) {
  if (zone < 2) return slot === 0
  if (zone === 8) return slot >= 0 && slot < 5
  if (zone === 2 || zone === 3) return slot === zone || slot === zone + 1
  return slot >= 0 && slot === helperSlot[zone]
}
export function onShift(s, slot, now = Math.floor(Date.now() / 1000)) {
  const hired = s?.upgrades ? s.upgrades[slot] : s?.worker
  // A pre-shift hire gets its first timer on the first saved action.
  return !!hired && (!s.until?.[slot] || now < s.until[slot])
}
export function timeLeft(s, slot, now = Math.floor(Date.now() / 1000)) {
  const left = Math.max(0, s.until?.[slot] ? s.until[slot] - now : shiftSeconds)
  return Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0')
}
export function activeCrew(s, t) {
  let flags = s.flags
  for (let j = 0; j < 5; j++) if (s.until?.[j] && s.until[j] <= t) flags &= ~(1 << j)
  return flags
}
// Grandfather the old 4,000-coin deal for a deposit already in progress.
// Return surplus to the wallet when a lower price covers the entire plot.
export function migrateDeposit(p) {
  if (!p.paid) return
  const cost = land[p.frontier + 1]
  if (p.paid >= cost) {
    p.fields[0].coins += p.paid - cost
    p.frontier++
    p.paid = 0
  } else if (cost > 4000) p.paid += cost - 4000
}
