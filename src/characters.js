import { catalog, wardrobe } from './wardrobe.js'
import { makeHero, studio } from './studio.js'
import { disposeModel } from './toys.js'

const $ = (id) => document.getElementById(id)
export function characters(scene, renderer, stopMovement, account) {
  let storage
  try {
    if (account.offline) storage = window.localStorage
  } catch {
    /* Browser storage disabled. */
  }
  const profile = wardrobe(storage, account.state?.profile)
  const dialog = $('settings'),
    gear = $('gear'),
    choices = $('choices'),
    action = $('resume')
  const view = studio(renderer, $('portrait'))
  const tabs = dialog.querySelectorAll('[data-slot]')
  const review = $('review')
  let current, character, look, slot, confirmedCost
  function updateCoins() {
    $('total').textContent = $('balance').textContent = profile.coins
  }
  function equip() {
    if (current) disposeModel(current.graphics)
    current = makeHero(profile.character, profile.outfit())
    gear.dataset.current = profile.character
    scene.add(current.graphics)
    updateCoins()
  }
  equip()
  function refresh(changed = true) {
    const active = slot === 'characters' ? character : look[slot]
    for (const button of choices.querySelectorAll('button'))
      button.setAttribute('aria-pressed', String(button.dataset.item === active))
    const entry = catalog[slot].find((o) => o.id === active)
    $('item-name').textContent = entry.name
    $('rarity').textContent =
      entry.id === 'none'
        ? 'Unequipped'
        : slot === 'characters'
          ? entry.collection || 'Character'
          : entry.rarity
    $('rarity').dataset.rarity = entry.rarity
    const { items, cost } = profile.quote(look)
    action.disabled = cost > profile.coins
    action.textContent = action.disabled
      ? 'Need ' + (cost - profile.coins) + (cost - profile.coins === 1 ? ' more coin' : ' more coins')
      : cost
        ? 'Buy ' + items.length + (items.length === 1 ? ' item' : ' items') + ' · ' + cost + ' coins'
        : 'Save & play'
    $('reset').hidden = !cost
    if (changed) view.show(character, look)
  }
  function category(name, changed = false) {
    slot = name
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.slot === slot))
    choices.replaceChildren()
    choices.dataset.category = slot
    let collection
    for (const entry of catalog[slot]) {
      if (entry.collection && entry.collection !== collection) {
        collection = entry.collection
        const title = document.createElement('div')
        title.className = 'collection-title'
        title.textContent = collection
        choices.append(title)
      }
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.item = entry.id
      if (entry.collection) button.dataset.collection = entry.collection
      button.dataset.rarity = entry.rarity
      const label = document.createElement('span')
      label.textContent = entry.name
      const status = document.createElement('small')
      if (profile.owns(entry)) {
        status.textContent = entry.id === 'none' ? '' : 'Owned'
      } else {
        status.innerHTML = '<i class="coin"><i class="star"></i></i>' + entry.price
        status.className = 'price'
        button.setAttribute('aria-label', entry.name + ', ' + entry.price + ' coins')
      }
      if (entry.id === 'none') {
        const empty = document.createElement('i')
        empty.className = 'empty'
        button.append(empty)
      } else button.append(view.thumbnail(slot, entry.id))
      button.append(label)
      if (slot !== 'characters') button.append(status)
      button.onclick = () => {
        if (slot === 'characters') {
          if (character === entry.id) return
          character = entry.id
          look = profile.outfit(character)
        } else look[slot] = entry.id
        view.face(slot === 'backpacks')
        refresh()
      }
      choices.append(button)
    }
    view.face(slot === 'backpacks')
    refresh(changed)
  }
  async function finish(cost) {
    const chosen = character,
      outfit = { ...look }
    dialog.querySelector('section').inert = true
    dialog.oncancel = (e) => e.preventDefault()
    const saved = await account.save(chosen, outfit, cost)
    dialog.querySelector('section').inert = false
    dialog.oncancel = null
    if (!saved) return
    if (!profile.apply(chosen, outfit, cost)) return
    equip()
    dialog.close()
  }
  action.onclick = () => {
    const { cost, items } = profile.quote(look)
    if (!cost) return finish(0)
    confirmedCost = cost
    $('shopping-list').replaceChildren(
      ...items.map((entry) => {
        const row = document.createElement('li')
        row.textContent = entry.name + ' · ' + entry.price + ' coins'
        return row
      }),
    )
    $('confirm').textContent = 'Buy & play · ' + cost + ' coins'
    review.showModal()
  }
  $('confirm').onclick = () => {
    review.close()
    finish(confirmedCost)
  }
  $('back').onclick = () => review.close()
  $('reset').onclick = () => {
    look = profile.outfit(character)
    category(slot, true)
  }
  for (const tab of tabs) tab.onclick = () => category(tab.dataset.slot)
  for (const button of dialog.querySelectorAll('[data-rotate]'))
    button.onclick = () => view.rotate(Number(button.dataset.rotate))
  gear.onclick = () => {
    stopMovement()
    character = profile.character
    look = profile.outfit()
    category('characters', true)
    dialog.showModal()
    choices.querySelector('[aria-pressed=true]').focus({ preventScroll: true })
  }
  dialog.onclick = (e) => {
    if (!dialog.oncancel && (e.target === dialog || e.target.closest('[data-dismiss]'))) dialog.close()
  }
  dialog.onclose = () => {
    if (!dialog.open) view.stop()
  }
  return {
    get coins() {
      return profile.coins
    },
    freeLook() {
      return { character: profile.character, look: profile.outfit() }
    },
    get current() {
      return current
    },
    get paused() {
      return dialog.open
    },
    earn() {
      profile.earn()
      updateCoins()
    },
  }
}
