import economy from './economy.json' with { type: 'json' }

export const capacity = (s) => economy.bagStart + economy.bagStep * (s.bag ?? 0)
// Pad index 3 already identifies a garden hire in existing saves and clients.
export const upgradePad = (tier) => (tier < 3 ? tier : tier + 1)

// Only move actual goods. Other bytes can contain plot clocks, worker times,
// grass in the pasture or old carrots already earmarked for the coop.
export function shareGoods(fields, active) {
  if (fields.length < 10) return
  for (const [id, zones] of economy.sharedProducts.entries()) {
    const dest = zones.includes(active) ? active : id === 1 ? 0 : -1
    if (dest < 0) continue
    const to = fields[dest]
    let n = dest ? to.stock[id] : to.inventory
    for (const z of zones) {
      if (z === dest) continue
      const from = fields[z]
      // Preserve legacy excess beyond a single byte at its original source.
      const move = Math.min(255 - n, z ? from.stock[id] : from.inventory)
      if (z) from.stock[id] -= move
      else from.inventory -= move
      n += move
    }
    if (dest) to.stock[id] = n
    else to.inventory = n
  }
}

// Workers in another zone may fill remaining space but cannot consume
// ingredients currently carried elsewhere.
export function crewOutside(fields) {
  return economy.sharedProducts.map((zones, id) =>
    zones.includes(8) ? zones.reduce((n, z) => (z === 8 ? n : n + fields[z].stock[id]), 0) : 0,
  )
}
export function fits(s, id, n = 1) {
  return s.stock[id] + (s.outside?.[id] ?? 0) + n <= capacity(s)
}
