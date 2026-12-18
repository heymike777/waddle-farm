import { catalog, slots } from './catalog.js'
export { catalog, slots }
export function wardrobe(storage, snapshot) {
  const key = 'pocket-harvest.wardrobe.v2.' + (snapshot?.wallet ?? (snapshot ? 'guest' : 'offline'))
  let data
  try {
    data = JSON.parse(
      storage?.getItem(key) ||
        (snapshot?.wallet && storage?.getItem('pocket-harvest.wardrobe.v2.guest')) ||
        'null',
    ) || { character: storage?.getItem('pocket-harvest.character') }
  } catch {
    /* Storage is optional for cosmetic preferences. */
  }
  const owned = new Set(snapshot?.owned || [])
  const owns = (entry) => !entry.price || owned.has(entry.id)
  const looks = {}
  function sanitize(source) {
    for (const { id } of catalog.characters) {
      const defaults = {
        hats: id === 'duck' ? 'straw' : 'none',
        backpacks: id === 'jupiter' ? 'orbit' : 'crate',
        glasses: 'none',
        effects: 'none',
      }
      for (const slot of slots) {
        const match = catalog[slot].find((entry) => entry.id === source?.[id]?.[slot] && owns(entry))
        if (match) defaults[slot] = match.id
      }
      looks[id] = defaults
    }
  }
  // Keep the requested IDs separate from the currently wearable items. A failed
  // Core lookup must not erase a paid item from the player's saved preference.
  const requested = { ...data?.looks, ...snapshot?.wardrobe?.looks }
  sanitize(requested)
  const selected = snapshot?.wardrobe?.character ?? data?.character
  let character = catalog.characters.find((entry) => entry.id === selected)?.id ?? 'duck'

  let coins = snapshot?.coins ?? (snapshot ? 0 : data?.coins || 0)
  function save() {
    try {
      storage?.setItem(
        key,
        JSON.stringify({ character, looks: requested, coins: snapshot ? undefined : coins }),
      )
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
    migrate: !!snapshot?.wallet && !snapshot.wardrobe && !!data?.character && character === selected,
    owns,
    quote,
    sync(ids) {
      owned.clear()
      for (const id of ids) owned.add(id)
      sanitize(requested)
    },
    get coins() {
      return coins
    },
    get character() {
      return character
    },
    outfit(id = character) {
      return { ...looks[id] }
    },
    setBalance(value) {
      coins = value
    },
    earn() {
      coins++
      if (!snapshot) save()
    },
    apply(id, look) {
      if (quote(look).cost) return false
      character = id
      requested[id] = looks[id] = { ...look }
      save()
      return true
    },
  }
}
