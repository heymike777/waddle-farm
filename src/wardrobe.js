import { catalog, slots } from './catalog.js'
export { catalog, slots }
const key = 'pocket-harvest.wardrobe.v1'
export function wardrobe(storage, snapshot) {
  let data = snapshot
  if (storage && !data) {
    try {
      data = JSON.parse(storage.getItem(key)) || { character: storage.getItem('pocket-harvest.character') }
    } catch {
      /* Continue without storage. */
    }
  }
  const owns = (entry) => !entry.price || owned.has(entry.id)
  const owned = new Set(Array.isArray(data?.owned) ? data.owned : [])
  const looks = {}
  for (const { id } of catalog.characters) {
    const defaults = {
      hats: id === 'duck' ? 'straw' : 'none',
      backpacks: id === 'jupiter' ? 'orbit' : 'crate',
      glasses: 'none',
      effects: 'none',
    }
    for (const slot of slots) {
      const match = catalog[slot].find((entry) => entry.id === data?.looks?.[id]?.[slot] && owns(entry))
      if (match) defaults[slot] = match.id
    }
    looks[id] = defaults
  }
  let character = catalog.characters.find((entry) => entry.id === data?.character)?.id ?? 'duck'
  let coins = Number.isSafeInteger(data?.coins) && data.coins > 0 ? data.coins : 0
  function save() {
    if (!storage) return
    try {
      storage.setItem(key, JSON.stringify({ character, coins, owned: [...owned], looks }))
    } catch {
      /* The outfit still works in this session. */
    }
  }
  function quote(look) {
    const items = slots
      .map((slot) => catalog[slot].find((entry) => entry.id === look[slot]))
      .filter((entry) => !owns(entry))
    return { items, cost: items.reduce((sum, entry) => sum + entry.price, 0) }
  }
  return {
    owns,
    quote,
    get coins() {
      return coins
    },
    get character() {
      return character
    },
    outfit(id = character) {
      return { ...looks[id] }
    },
    snapshot() {
      return { character, coins, owned: [...owned], looks }
    },
    earn() {
      coins++
      save()
    },
    apply(id, look, confirmedCost = 0) {
      const { items, cost } = quote(look)
      if (cost !== confirmedCost || cost > coins) return false
      coins -= cost
      for (const entry of items) owned.add(entry.id)
      character = id
      looks[id] = { ...look }
      save()
      return true
    },
  }
}
