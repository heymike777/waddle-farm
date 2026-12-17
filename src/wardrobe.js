import { valley } from './valley.js'

// Item IDs are shared across characters. Only the equipped slots belong to a hero.
function item(id, name, price = 0, rarity = 'Common') {
  return { id, name, price, rarity }
}
const none = item('none', 'None')
export const catalog = {
  characters: [
    item('duck', 'Duckling'),
    item('bonk', 'BONK Dog'),
    item('jupiter', 'Jupiter Cat'),
    ...Object.entries(valley).map(([id, { name }]) => ({
      ...item(id, name),
      collection: 'Danger Valley Ducks',
    })),
  ],
  hats: [
    none,
    item('straw', 'Straw Hat'),
    item('sprout', 'Sprout Cap', 8, 'Uncommon'),
    item('beanie', 'Snow Puff', 16, 'Rare'),
    item('wizard', 'Stardust', 32, 'Epic'),
    item('crown', 'Royal Gold', 64, 'Legendary'),
  ],
  backpacks: [
    none,
    item('crate', 'Farm Crate'),
    item('exchange', 'Backpack Exchange'),
    item('orbit', 'Orbit Pack'),
    item('ladybug', 'Ladybug', 12, 'Uncommon'),
    item('jet', 'Jetpack', 32, 'Epic'),
    item('reef', 'Mini Reef', 60, 'Legendary'),
  ],
  glasses: [
    none,
    item('round', 'Bookworm'),
    item('shades', 'Cool Blue', 12, 'Rare'),
    item('hearts', 'Lovebug', 24, 'Epic'),
  ],
  effects: [
    none,
    item('spark', 'Starshine'),
    item('wings', 'Butterflies', 20, 'Rare'),
    item('rainbow', 'Rainbow', 80, 'Mythic'),
  ],
}
export const slots = Object.keys(catalog).filter((key) => key !== 'characters')
const key = 'pocket-harvest.wardrobe.v1'
export function wardrobe(storage) {
  let data
  try {
    data = JSON.parse(storage.getItem(key)) || { character: storage.getItem('pocket-harvest.character') }
  } catch {
    /* Continue without storage. */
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
