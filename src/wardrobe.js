import { storageKeyFor } from './network.js'
import { activeSkinIds, requiredIds } from './skin-store.js'
import { catalog, slots } from './catalog.js'
export { catalog, slots }
export function wardrobe(storage, snapshot) {
  const key = storageKeyFor('wardrobe.v2.') + (snapshot?.wallet ?? (snapshot ? 'guest' : 'offline'))
  let data
  try {
    data = JSON.parse(
      storage?.getItem(key) ||
        (snapshot?.wallet && storage?.getItem(storageKeyFor('wardrobe.v2.guest'))) ||
        'null',
    ) || { character: storage?.getItem(storageKeyFor('character')) }
  } catch {
    /* Storage is optional for cosmetic preferences. */
  }
  const owned = new Set(snapshot?.owned || [])
  const skin = (entry) => catalog.characters.some((c) => c.id === entry.id && c.id !== 'duck')
  // Only the standalone, walletless playtest file has unrestricted characters.
  const owns = (entry) => owned.has(entry.id) || (skin(entry) ? !snapshot : !entry.price)
  let shop = snapshot?.shop
  let claimed = new Set(snapshot?.claimed)
  function offer(id, completed) {
    const rule = shop?.skins[id]
    if (!activeSkinIds.includes(id) || rule?.retired) return { blocked: 'Unavailable' }
    if (!rule) return { blocked: 'Store offline' }
    const { lamports: price, trucks = 0 } = rule
    if (trucks && claimed.has(id)) return { blocked: 'Already claimed' }
    if (trucks > completed) return { blocked: completed + ' / ' + trucks + ' trucks' }
    return { price, trucks, feeWallet: shop.feeWallet }
  }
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
  let preferred = catalog.characters.find((entry) => entry.id === selected) ?? catalog.characters[0]
  let character = owns(preferred) ? preferred.id : 'duck'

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
  function quote(look, id = character, completed = 0) {
    const items = []
    let blocked
    for (const key of requiredIds(id, look)) {
      const entry =
        catalog.characters.find((c) => c.id === key) ??
        slots.flatMap((slot) => catalog[slot]).find((c) => c.id === key)
      if (owns(entry)) continue
      const item = key === id ? { ...entry, ...offer(id, completed) } : entry
      blocked ??= item.blocked
      items.push(item)
    }
    return { items, blocked, cost: items.reduce((sum, item) => sum + item.price, 0) }
  }
  return {
    migrate: !!snapshot?.wallet && !snapshot.wardrobe && !!data?.character && character === selected,
    owns,
    offer,
    packOffer(pack) {
      const ownedCount = pack.items.filter(owns).length
      const prices = pack.items.map(({ id }) => shop?.skins[id]?.lamports)
      const total = prices.reduce((sum, price) => sum + (price || 0), 0)
      let blocked
      if (!snapshot?.wallet) blocked = 'Wallet required'
      else if (ownedCount === pack.items.length) blocked = 'Owned'
      else if (ownedCount) blocked = 'Buy remaining characters individually'
      else if (!prices.every(Boolean) || total <= pack.price) blocked = 'Unavailable'
      return { ...pack, blocked, feeWallet: shop?.feeWallet, total }
    },
    quote,
    sync(ids, settings = shop, redeemed = claimed) {
      shop = settings
      claimed = new Set(redeemed)
      owned.clear()
      for (const id of ids) owned.add(id)
      sanitize(requested)
      character = owns(preferred) ? preferred.id : 'duck'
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
      if (quote(look, id).items.length) return false
      preferred = catalog.characters.find((c) => c.id === id)
      character = id
      requested[id] = looks[id] = { ...look }
      save()
      return true
    },
  }
}
