import { label as networkLabel } from './network.js'
import { valley, loadValley } from './valley.js'
import { track } from './telemetry.js'
import { packs, requiredIds } from './skin-store.js'
import { catalog, wardrobe } from './wardrobe.js'
import { makeHero, studio } from './studio.js'
import { disposeModel } from './toys.js'

const $ = (id) => document.getElementById(id)
export async function characters(scene, renderer, stopMovement, account, visitWorkshop) {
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
          owned: account.initial?.ids,
          shop: account.initial?.shop,
          claimed: account.initial?.claimed,
          wardrobe: account.state?.wardrobe,
        },
  )
  const dialog = $('settings'),
    gear = $('gear'),
    choices = $('choices'),
    action = $('resume')
  const shopButton = $('shop-wallet')
  const needsWallet = () => account.local && !account.shopWallet
  let linkedTrucks = account.initial?.completed ?? 0
  let linking = false
  const view = studio(renderer, $('portrait'))
  const tabs = dialog.querySelectorAll('[data-slot]')
  const review = $('review')
  const packButton = $('packs')
  packButton.hidden = !!account.offline
  const visit = $('visit-workshop')
  let current,
    backpack,
    character,
    look,
    slot,
    ownershipUnavailable = account.initial === null,
    saving = false,
    checking = false
  const sol = (price) => (price / 1e9).toFixed(9).replace(/\.?0+$/, '') + ' SOL'
  const completed = () => (account.local ? linkedTrucks : (account.state?.truck?.completed ?? 0))
  const quote = () => profile.quote(look, character, completed())
  const mintLabel = (cost) => (cost ? 'Mint · ' + sol(cost) : 'Claim NFT')
  function sync(result) {
    linkedTrucks = result?.completed ?? 0
    const previous = profile.character,
      before = profile.outfit()
    profile.sync(result?.ids ?? [], result?.shop ?? null, result?.claimed ?? [])
    if (
      previous !== profile.character ||
      Object.keys(before).some((key) => before[key] !== profile.outfit()[key])
    )
      equip()
  }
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
  if (valley[profile.character]) {
    try {
      await loadValley()
    } catch {
      // Do not change the equipped outfit if its asset was temporarily unavailable.
      track('asset_error')
      const msg = $('asset-error')
      msg.textContent = 'Could not load your character. Tap to reload.'
      msg.hidden = false
      msg.onclick = () => location.reload()
      window.addEventListener('online', () => location.reload(), { once: true })
      return new Promise(() => {})
    }
  }
  equip()
  if (profile.migrate && account.initial && account.state.version >= 2)
    void account.equip(profile.character, profile.outfit()).catch(() => sync(null))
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
    const { cost, items, blocked } = quote()
    const needsMint = items.length > 0
    visit.hidden =
      !account.state || slot !== 'backpacks' || needsMint || document.body.classList.contains('practicing')
    if (!visit.hidden) {
      const currentLook = profile.outfit()
      const changed =
        character !== profile.character || Object.keys(look).some((key) => look[key] !== currentLook[key])
      visit.textContent = changed ? 'Save & visit workshop ›' : 'Visit workshop ›'
    }
    $('rarity').hidden = !visit.hidden
    visit.disabled = checking || ownershipUnavailable
    packButton.disabled = checking || ownershipUnavailable
    if (account.local) {
      shopButton.disabled = checking
      shopButton.querySelector('b').textContent = needsWallet()
        ? 'Connect wallet'
        : `${networkLabel} · ` + account.shopWallet.slice(0, 4) + '…' + account.shopWallet.slice(-4)
    }
    action.disabled =
      checking || (!ownershipUnavailable && needsMint && !needsWallet() && (!account.wallet || !!blocked))
    action.textContent = checking
      ? 'Checking wallet…'
      : ownershipUnavailable
        ? 'Retry wallet check'
        : !needsMint
          ? 'Save & play'
          : account.offline
            ? 'Online only'
            : !account.wallet
              ? 'Wallet required'
              : needsWallet()
                ? 'Connect wallet'
                : blocked || mintLabel(cost)
    $('reset').hidden = !needsMint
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
      const status = document.createElement('small')
      if (profile.owns(entry)) {
        status.textContent =
          entry.id === 'none'
            ? ''
            : entry.id === 'duck'
              ? 'Starter'
              : account.offline
                ? 'Offline'
                : entry.price || slot === 'characters'
                  ? 'Owned'
                  : 'Free'
      } else {
        const offer = slot === 'characters' ? profile.offer(entry.id, completed()) : entry
        status.textContent = !account.wallet
          ? 'Wallet required'
          : ownershipUnavailable
            ? 'Check wallet'
            : offer.blocked || (offer.trucks ? 'Claim NFT' : sol(offer.price))
        status.className = 'price'
      }
      button.setAttribute('aria-label', entry.name)
      button.setAttribute('aria-description', status.textContent)
      if (entry.id === 'none') {
        const empty = document.createElement('i')
        empty.className = 'empty'
        button.append(empty)
      } else button.append(view.thumbnail(slot, entry.id))
      button.append(label)
      if (slot !== 'characters' || !account.offline) button.append(status)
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
    if (saving || checking || ownershipUnavailable || quote().items.length) return false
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
        sync(null)
        ownershipUnavailable = true
        action.textContent = 'Retry wallet check'
        return false
      }
      if (!profile.apply(character, look)) return false
      equip()
      dialog.close()
      return true
    } catch {
      sync(null)
      ownershipUnavailable = true
      action.textContent = 'Retry wallet check'
      return false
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
    if (!account.wallet || linking || checking || saving || review.open) return
    checking = true
    if (dialog.open) refresh(false)
    try {
      const result = await account.inventory()
      if (saving || review.open) return
      ownershipUnavailable = false
      const untouched =
        dialog.open && Object.keys(look).every((key) => look[key] === profile.outfit(character)[key])
      sync(result)
      if (untouched) look = profile.outfit(character)
    } catch {
      sync(null)
      ownershipUnavailable = true
    } finally {
      checking = false
      if (dialog.open && !review.open && !saving) category(slot, true, true)
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !review.open) void syncItems()
  })
  if (account.wallet) {
    window.addEventListener('focus', () => {
      if (!document.hidden && account.shopWallet) void syncItems()
    })
    setInterval(() => {
      if (!document.hidden && !dialog.open && requiredIds(profile.character, profile.outfit()).length)
        void syncItems()
    }, 60000)
  }
  const confirm = $('confirm'),
    notice = $('mint-status')
  async function connectForMint(pack, checkout = true) {
    if (checking || saving || linking) return
    linking = true
    try {
      await account.linkWardrobe()
    } finally {
      linking = false
    }
    await syncItems()
    if (!dialog.open || !checkout || !account.shopWallet || ownershipUnavailable) return
    if (pack) {
      const current = profile.packOffer(pack)
      if (current.blocked) showPacks()
      else reviewMint(false, current)
    } else if (quote().items.length) reviewMint()
  }
  shopButton.onclick = () => connectForMint(null, false)
  function packCard(pack, selectable) {
    const row = document.createElement('li')
    const card = document.createElement(selectable ? 'button' : 'div')
    card.dataset.pack = pack.id
    card.className = 'pack-card'
    const heading = document.createElement('strong')
    heading.textContent = pack.name
    if (pack.total > pack.price) {
      const saving = document.createElement('small')
      saving.textContent = 'Save ' + sol(pack.total - pack.price)
      heading.append(saving)
    }
    const group = document.createElement('span')
    group.className = 'pack-figures'
    for (const item of pack.items) {
      const member = document.createElement('span')
      const thumb = view.thumbnail('characters', item.id)
      const copy = thumb.cloneNode()
      copy.getContext('2d').drawImage(thumb, 0, 0)
      member.append(copy, item.name)
      if (profile.owns(item)) member.append(' ✓')
      group.append(member)
    }
    const price = document.createElement('span')
    price.className = 'pack-price'
    price.textContent = pack.blocked || (needsWallet() ? 'Connect · ' : '') + sol(pack.price)
    if (!pack.blocked && pack.total > pack.price) {
      const original = document.createElement('s')
      original.textContent = sol(pack.total)
      price.prepend(original)
    }
    if (selectable) {
      card.disabled = !!pack.blocked
      card.onclick = () => {
        if (!needsWallet()) return reviewMint(false, pack)
        review.close()
        void connectForMint(pack)
      }
      if (!pack.blocked) price.append('  ›')
    }
    card.append(heading, group, price)
    row.append(card)
    return row
  }
  function showPacks() {
    review.classList.add('packs')
    $('buy-title').textContent = 'Character packs'
    $('shopping-list').replaceChildren(...packs.map((pack) => packCard(profile.packOffer(pack), true)))
    notice.textContent = `${networkLabel} · One NFT per character.`
    confirm.hidden = true
    $('back').textContent = 'Back to wardrobe'
    $('back').onclick = () => review.close()
    if (!review.open) review.showModal()
    review.scrollTop = 0
  }
  packButton.onclick = showPacks
  function reviewMint(reward = false, pack) {
    const { cost, items, blocked } = pack ? { ...pack, cost: pack.price } : quote()
    if (!items.length || blocked || checking || ownershipUnavailable || !account.shopWallet) return
    review.classList.toggle('packs', !!pack)
    confirm.hidden = false
    $('buy-title').textContent = reward
      ? 'Truck reward unlocked!'
      : pack
        ? 'Mint ' + items.length + ' characters?'
        : 'Mint to your wallet?'
    $('back').textContent = reward ? 'Skip' : pack ? 'Back to packs' : 'Back to wardrobe'
    $('back').onclick = pack ? showPacks : () => review.close()
    if (pack) $('shopping-list').replaceChildren(packCard(pack, false))
    else
      $('shopping-list').replaceChildren(
        ...items.map((entry) => {
          const row = document.createElement('li')
          row.textContent =
            entry.name + ' · ' + (entry.trucks ? '0 SOL · ' + entry.trucks + ' trucks' : sol(entry.price))
          return row
        }),
      )
    const receiver = pack?.feeWallet ?? items.find((i) => i.feeWallet && i.price)?.feeWallet
    const owner = account.shopWallet
    notice.textContent =
      `${networkLabel} · Mint to ` +
      owner.slice(0, 5) +
      '…' +
      owner.slice(-5) +
      '. Your wallet also pays account rent, Core and network fees.' +
      (receiver ? ' Skin payment to ' + receiver.slice(0, 5) + '…' + receiver.slice(-5) + '.' : '') +
      (reward ? ' Claim later in Wardrobe if you skip.' : '')
    confirm.textContent = mintLabel(cost)
    confirm.disabled = false
    confirm.onclick = async () => {
      confirm.disabled = $('back').disabled = true
      review.oncancel = (e) => e.preventDefault()
      notice.textContent =
        reward || items.some((i) => i.trucks)
          ? 'Checking your Solana save…'
          : 'Check the transaction in your wallet.'
      try {
        const result = await account.buy(items, pack)
        sync(result)
        if (!items.every((item) => result.ids.includes(item.id))) throw Error()
        if (pack) {
          category('characters', true)
          showPacks()
          notice.textContent = pack.name + ' unlocked! Choose a character in Wardrobe.'
        } else {
          review.close()
          await finish()
        }
      } catch (error) {
        $('back').textContent = 'Back to wardrobe'
        $('back').onclick = () => review.close()
        notice.textContent = error.message.startsWith('Save to Solana')
          ? error.message
          : ['Wrong wallet', 'Wallet unavailable'].includes(error.message)
            ? `Reconnect the same ${networkLabel} wallet to mint.`
            : 'Mint not confirmed. Return to Wardrobe to check ownership before retrying.'
      } finally {
        review.oncancel = null
        $('back').disabled = false
      }
    }
    if (!review.open) review.showModal()
    review.scrollTop = 0
  }
  action.onclick = () => {
    if (ownershipUnavailable) return syncItems()
    if (!quote().items.length) return finish()
    if (needsWallet()) return connectForMint()
    reviewMint()
  }
  review.onclose = () => {
    if (review.open || saving) return
    if (dialog.open && $('back').textContent === 'Skip' && !confirm.disabled) {
      dialog.close()
      return
    }
    if (dialog.open) void syncItems()
  }
  $('reset').onclick = () => {
    character = profile.character
    look = profile.outfit(character)
    category(slot, true)
  }
  for (const tab of tabs) tab.onclick = () => category(tab.dataset.slot)
  for (const button of dialog.querySelectorAll('[data-rotate]'))
    button.onclick = () => view.rotate(Number(button.dataset.rotate))
  async function open(id = profile.character) {
    if (!valley.sol.data) {
      gear.setAttribute('aria-busy', 'true')
      try {
        await loadValley()
      } catch {
        track('asset_error')
        const msg = $('asset-error')
        msg.onclick = () => location.reload()
        msg.hidden = false
        setTimeout(() => (msg.hidden = true), 4000)
        return false
      } finally {
        gear.removeAttribute('aria-busy')
      }
    }
    if (document.querySelector('dialog[open]')) return false
    stopMovement()
    character = id
    look = profile.outfit(id)
    category('characters', true)
    dialog.showModal()
    choices.scrollTop = 0
    showSelected().focus({ preventScroll: true })
    return true
  }
  gear.onclick = async () => {
    if (await open()) void syncItems()
  }
  dialog.onclick = (e) => {
    if (!dialog.oncancel && (e.target === dialog || e.target.closest('[data-dismiss]'))) dialog.close()
  }
  dialog.onclose = () => {
    if (!dialog.open) view.stop()
  }
  return {
    async truckReward(previous) {
      if (account.local || !account.wallet || dialog.open || review.open) return
      await syncItems()
      if (
        dialog.open ||
        review.open ||
        checking ||
        ownershipUnavailable ||
        document.querySelector('dialog[open]')
      )
        return
      const reward = catalog.characters.find((entry) => {
        const offer = profile.offer(entry.id, completed())
        return !profile.owns(entry) && offer.trucks > previous
      })
      if (!reward) return
      if (await open(reward.id)) reviewMint(true)
    },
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
      return dialog.open || review.open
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
