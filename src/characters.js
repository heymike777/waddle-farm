import { catalog, wardrobe } from './wardrobe.js'
import { makeHero, studio } from './studio.js'
import { disposeModel } from './toys.js'

const $ = (id) => document.getElementById(id)
export function characters(scene, renderer, stopMovement, account, visitWorkshop) {
  let storage
  try {
    // Demo outfits live only in the temporary farm, never in guest or wallet preferences.
    if (!account.demo) storage = window.localStorage
  } catch {
    /* Browser storage disabled. */
  }
  const profile = wardrobe(
    storage,
    account.offline
      ? undefined
      : {
          wallet: account.wallet,
          coins: account.state?.coins,
          owned: account.initialItems,
          wardrobe: account.state?.wardrobe,
        },
  )
  const dialog = $('settings'),
    gear = $('gear'),
    choices = $('choices'),
    action = $('resume')
  if (account.local) dialog.querySelector('.wallet b').textContent = account.demo ? 'Demo' : 'Local'
  const view = studio(renderer, $('portrait'))
  const tabs = dialog.querySelectorAll('[data-slot]')
  const review = $('review')
  const visit = $('visit-workshop')
  let current,
    backpack,
    character,
    look,
    slot,
    ownershipUnavailable = account.initialItems === null,
    saving = false,
    checking = false
  const sol = (price) => price / 1e9 + ' SOL'
  const balance = () => (account.state?.active >= 2 ? account.state.coins : profile.coins)
  function updateCoins() {
    if (!document.body.classList.contains('practicing')) $('total').textContent = balance()
  }
  function equip() {
    if (current) disposeModel(current.graphics)
    const outfit = profile.outfit()
    backpack = outfit.backpacks
    current = makeHero(profile.character, outfit)
    gear.dataset.current = profile.character
    scene.add(current.graphics)
    updateCoins()
  }
  equip()
  if (profile.migrate && account.initialItems && account.state.version >= 2)
    void account.equip(profile.character, profile.outfit())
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
          ? `Character ${catalog.characters.indexOf(entry) + 1} of ${catalog.characters.length}`
          : entry.rarity
    const { cost } = profile.quote(look)
    visit.hidden =
      !account.state || slot !== 'backpacks' || !!cost || document.body.classList.contains('practicing')
    if (!visit.hidden) {
      const currentLook = profile.outfit()
      const changed =
        character !== profile.character || Object.keys(look).some((key) => look[key] !== currentLook[key])
      visit.textContent = changed ? 'Save & visit workshop ›' : 'Visit workshop ›'
    }
    $('rarity').hidden = !visit.hidden
    action.disabled = checking || (!!cost && !account.wallet)
    visit.disabled = checking || ownershipUnavailable
    action.textContent = !cost
      ? 'Save & play'
      : account.offline
        ? 'Online only'
        : !account.wallet
          ? 'Wallet required'
          : checking
            ? 'Checking wallet…'
            : 'Mint · ' + sol(cost)
    $('reset').hidden = !cost
    if (ownershipUnavailable) action.textContent = checking ? 'Checking wallet…' : 'Retry wallet check'
    if (changed) view.show(character, look)
  }
  function scrollEdges() {
    choices.classList.toggle('more-above', choices.scrollTop > 1)
    choices.classList.toggle(
      'more-below',
      choices.scrollHeight - choices.scrollTop > choices.clientHeight + 1,
    )
  }
  choices.onscroll = scrollEdges
  new ResizeObserver(scrollEdges).observe(choices)
  function showSelected() {
    const active = choices.querySelector('[aria-pressed=true]')
    active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    scrollEdges()
    return active
  }
  function category(name, changed = false, preserveScroll = false) {
    const scroll = choices.scrollTop
    const focused = choices.contains(document.activeElement) && document.activeElement.dataset.item
    slot = name
    for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.slot === slot))
    choices.replaceChildren()
    choices.dataset.category = slot
    for (const entry of catalog[slot]) {
      const button = document.createElement('button')
      button.type = 'button'
      button.dataset.item = entry.id
      const label = document.createElement('span')
      label.textContent = entry.shortName ?? entry.name
      if (entry.shortName) button.setAttribute('aria-label', entry.name)
      const status = document.createElement('small')
      if (profile.owns(entry)) {
        status.textContent =
          entry.id === 'none' ? '' : account.demo ? 'Demo' : account.local && entry.price ? 'Test' : 'Owned'
      } else {
        status.textContent = sol(entry.price)
        status.className = 'price'
        button.setAttribute('aria-label', entry.name + ', ' + sol(entry.price))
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
        showSelected()
      }
      choices.append(button)
    }
    view.face(slot === 'backpacks')
    refresh(changed)
    choices.scrollTop = preserveScroll ? scroll : 0
    if (preserveScroll) {
      if (focused) choices.querySelector(`[data-item="${focused}"]`)?.focus({ preventScroll: true })
      scrollEdges()
    } else if (dialog.open) showSelected()
  }
  async function finish() {
    if (saving || profile.quote(look).cost) return false
    if (account.wallet && account.state.version < 2) {
      action.textContent = 'Sign out and reconnect first'
      return false
    }
    saving = true
    dialog.inert = true
    dialog.oncancel = (e) => e.preventDefault()
    action.textContent = 'Saving…'
    try {
      if (account.wallet && !(await account.equip(character, look))) {
        action.textContent = 'Could not save outfit'
        return false
      }
      if (!profile.apply(character, look)) return false
      equip()
      dialog.close()
      return true
    } finally {
      dialog.oncancel = null
      dialog.inert = false
      saving = false
    }
  }
  visit.onclick = async () => {
    if (await finish()) void visitWorkshop()
  }
  async function syncItems() {
    if (account.local || !account.wallet || checking || saving) return
    checking = true
    if (dialog.open) refresh(false)
    try {
      const before = profile.outfit()
      const ids = await account.owned()
      if (saving || review.open) return
      ownershipUnavailable = false
      const untouched =
        dialog.open && Object.keys(look).every((key) => look[key] === profile.outfit(character)[key])
      profile.sync(ids)
      if (untouched) look = profile.outfit(character)
      if (Object.keys(before).some((slot) => before[slot] !== profile.outfit()[slot])) equip()
    } catch {
      ownershipUnavailable = true
    } finally {
      checking = false
      if (dialog.open && !review.open && !saving) category(slot, true, true)
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !review.open) void syncItems()
  })
  const confirm = $('confirm'),
    notice = $('mint-status')
  action.onclick = () => {
    if (ownershipUnavailable) return syncItems()
    const { cost, items } = profile.quote(look)
    if (!cost) return finish()
    $('shopping-list').replaceChildren(
      ...items.map((entry) => {
        const row = document.createElement('li')
        row.textContent = entry.name + ' · ' + sol(entry.price)
        return row
      }),
    )
    notice.textContent = 'Devnet only. Your wallet also pays account rent and minting fees.'
    confirm.textContent = 'Mint · ' + sol(cost)
    confirm.disabled = false
    confirm.onclick = async () => {
      confirm.disabled = $('back').disabled = true
      review.oncancel = (e) => e.preventDefault()
      notice.textContent = 'Check the transaction in your wallet.'
      try {
        const ids = await account.buy(items)
        if (!items.every((item) => ids.includes(item.id))) throw Error()
        profile.sync(ids)
        review.close()
        await finish()
      } catch {
        notice.textContent = 'Mint not confirmed. Check your Devnet wallet before trying again.'
      } finally {
        review.oncancel = null
        $('back').disabled = false
      }
    }
    review.showModal()
  }
  review.onclose = () => {
    if (dialog.open) void syncItems()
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
    void syncItems()
    choices.scrollTop = 0
    showSelected().focus({ preventScroll: true })
  }
  dialog.onclick = (e) => {
    if (!dialog.oncancel && (e.target === dialog || e.target.closest('[data-dismiss]'))) dialog.close()
  }
  dialog.onclose = () => {
    if (!dialog.open) view.stop()
  }
  return {
    landscape: view.landscape,
    get coins() {
      return balance()
    },
    get current() {
      return current
    },
    get backpack() {
      return backpack
    },
    get paused() {
      return dialog.open
    },
    syncCoins() {
      profile.setBalance(account.state.coins)
      updateCoins()
    },
    earn() {
      profile.earn()
      updateCoins()
    },
  }
}
