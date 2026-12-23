import { assertHost, isDevnet, network, label, storageKeyFor, verifyNetwork } from './network.js'
import { reconnect, temporary } from './reconnect.js'
import { track } from './telemetry.js'
import proposal from '../skins.json' with { type: 'json' }
import { requiredIds, decodeShop, encodeShop } from './skin-store.js'
import { gardenHire, onShift, shiftLabel, timeLeft } from './economy.js'
import { getWallets } from '@wallet-standard/app'
import { walletChoices, gameLink, browseLink, useTestWallet } from './wallets.js'
import { demoKey, localFarm } from './local-farm.js'
import { slots } from './catalog.js'
import bs58 from 'bs58'
import { autosave } from './autosave.js'
import { TruckDeliveryError } from './truck.js'
import { farmFor, storeFor, sessionSigner, base, rpc, warmRollup } from './chain.js'
import { farmPanelArt, farmPanorama } from './farm-panel.js'
import { farms } from './chapter.js'

const $ = (id) => document.getElementById(id)
const dialog = $('account'),
  message = $('sign-status'),
  options = $('wallets'),
  button = $('connect'),
  hud = $('wallet'),
  back = $('wallet-back')
assertHost(location.hostname)
const demo = new URLSearchParams(location.search).get('demo') === '1'
const local = demo || useTestWallet(location)
const registry = getWallets()
const shopLinkKey = storageKeyFor(demo ? 'demo.shop' : 'local.shop')
const storageKey = 'pocket-harvest.' + network.id + '.session'
const tutorial = storageKeyFor('delivery')
const wallets = () => walletChoices(registry.get())
function switchDemo() {
  const url = new URL(location.href)
  url.hash = ''
  if (demo) {
    sessionStorage.removeItem(demoKey)
    sessionStorage.removeItem(shopLinkKey)
    url.searchParams.delete('demo')
  } else url.searchParams.set('demo', '1')
  location.replace(url)
}
function lock(title, detail) {
  dialog.classList.remove('welcoming', 'choosing', 'managing', 'saving')
  dialog.onkeydown = null
  $('farmhand').hidden = true
  back.textContent = 'Back to farm'
  options.inert = false
  $('sign-title').textContent = title
  $('sign-detail').textContent = detail
  message.textContent = ''
  options.replaceChildren()
  button.hidden = button.disabled = back.disabled = false
  back.hidden = true
  if (!dialog.open) dialog.showModal()
  dialog.oncancel = (e) => {
    if (back.hidden || button.disabled) e.preventDefault()
  }
}
function recover(error) {
  if (demo) {
    lock('Demo paused', 'Could not load the demo in this tab. Exit to reset it.')
    $('connect-label').textContent = 'Exit & reset demo'
    button.onclick = switchDemo
    return
  }
  let detail = 'Could not confirm your last action. Reload the latest MagicBlock save.'
  if (local) {
    if (error?.message === 'Local save changed')
      detail = 'Another tab updated this farm. Reload to continue from the latest save.'
    else if (error?.name === 'QuotaExceededError' || error?.name === 'SecurityError')
      detail = 'Browser storage is full or unavailable. Check your storage settings and reload.'
    else detail = 'Could not apply the last action. Reload to continue from your latest local save.'
  }
  lock('Farm paused', detail)
  $('connect-label').textContent = 'Reload farm'
  button.onclick = () => location.reload()
  if (local) return
  const reset = document.createElement('button')
  reset.textContent = 'Reconnect wallet'
  reset.onclick = () => {
    sessionStorage.removeItem(storageKey)
    location.reload()
  }
  options.append(reset)
}
export async function connectFarm() {
  if (location.protocol === 'file:') return { offline: true, record() {} }
  const restore = !local && location.hash === '#restore'
  let tutorialStarted = false
  if (restore || (!local && location.hash === '#delivery')) {
    history.replaceState(null, '', gameLink(location, false))
    if (!restore) sessionStorage.setItem(tutorial, 'done')
  }
  let complete = !local && sessionStorage.getItem(tutorial) === 'done'
  let saved, wallet, session, farm, state, shop, shopLink
  if (local) {
    try {
      farm = demo ? localFarm(sessionStorage, { demo }) : localFarm(localStorage)
      wallet = farm.wallet
      state = farm.state
    } catch (error) {
      recover(error)
      return null
    }
  } else {
    try {
      saved = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
    } catch {
      sessionStorage.removeItem(storageKey)
    }
  }
  if (local) {
    // The local farm ID is not a Solana address. Remember only a public address
    // and provider for this tab, never a signer or a list of simulated purchases.
    try {
      const link = JSON.parse(sessionStorage.getItem(shopLinkKey))
      if (link?.provider && bs58.decode(link.wallet).length === 32) {
        shop = await storeFor(link.wallet)
        shopLink = link
      }
    } catch {
      sessionStorage.removeItem(shopLinkKey)
    }
  }
  if (saved) {
    try {
      session = sessionSigner(bs58.decode(saved.seed))
      farm = await farmFor(saved.wallet)
      await verifyNetwork(rpc, { farm: true })
      state = await farm.open(session)
      if (state) {
        wallet = saved.wallet
        shop = await storeFor(wallet)
        shopLink = saved
      } else {
        sessionStorage.removeItem(storageKey)
        complete = true
        sessionStorage.setItem(tutorial, 'done')
      }
    } catch (error) {
      if (farm && temporary(error)) reconnect(() => farm.open(session), recover)
      else recover(error)
      return null
    }
  }
  let rev = state?.rev,
    failed = false,
    busy = false,
    pickWallet = false,
    stop,
    walkToHire,
    roster
  const actions = []
  let saving = Promise.resolve(state?.coins),
    timer
  const now = Date.now()
  let origin = now - performance.now()
  let lastFrame, stamp
  function frameTime(frame) {
    // The animation clock can stop during device sleep. Re-anchor it to the
    // clock used by delivery validation, keeping one timestamp per frame.
    if (frame !== lastFrame) {
      const wall = Date.now()
      if (Math.abs(origin + frame - wall) > 1000) origin = wall - frame
      lastFrame = frame
      stamp = Math.round(origin + frame)
    }
    return stamp
  }
  function flush(op = 1, destination) {
    if (op !== 1 && actions.length) flush()
    clearTimeout(timer)
    if (wallet && (actions.length || op !== 1)) {
      const batch = actions.splice(0)
      saving = saving
        .then(async () => {
          if (failed) return
          const payload = op === 1 ? batch : destination
          const update = local ? farm.update(rev, op, payload) : await farm.update(session, rev, op, payload)
          state = update
          rev = update.rev
          return update.coins
        })
        .catch((error) => {
          // An NFT can move between the ownership lookup and the session write.
          if (op === 14 && /^Transaction (simulation failed|failed)/i.test(error.message)) return state.coins
          // A rejected local load has not written anything. Keep the queue
          // usable, but never retry an unconfirmed network transaction here.
          if (local && op === 15 && error instanceof TruckDeliveryError) {
            console.warn('Truck delivery rejected', error.message)
            return state.coins
          }
          if (local) console.warn('Local farm update rejected', op, error.message)
          track('save_error')
          if (!local && temporary(error)) lost()
          else {
            failed = true
            recover(error)
          }
        })
    }
    return saving
  }
  function record(type, player, frame, plot, zone) {
    if (failed || !wallet) return
    if (backup && !actions.length) void warmRollup().catch(() => {})
    actions.push({ type, x: player.x, z: player.z, plot, zone, at: frameTime(frame) })
    clearTimeout(timer)
    if (local || actions.length >= 10) void flush()
    else timer = setTimeout(flush, 200)
  }
  function lost() {
    if (failed) return
    failed = true
    stop?.()
    clearTimeout(timer)
    clearInterval(heartbeat)
    backup?.stop()
    reconnect(async () => {
      await saving
      return farm.open(session)
    }, recover)
  }
  let backup, heartbeat
  if (wallet && !local) {
    backup = autosave({
      state: () => state,
      confirmed: farm.confirmedRev,
      commit: (revision) => farm.checkpoint(session, revision),
      changed(text) {
        if (dialog.open && dialog.classList.contains('managing') && !busy && !failed)
          message.textContent = text
      },
    })
    function tick() {
      if (failed || state.expires <= Date.now()) {
        clearInterval(heartbeat)
        return
      }
      if (document.hidden) return
      if (backup.dirty()) void warmRollup().catch(() => {})
      void backup.save()
    }
    window.addEventListener('offline', () => {
      if (!busy) lost()
    })
    tick()
    heartbeat = setInterval(tick, 10000)
    if (!navigator.onLine) lost()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) leave()
      else tick()
    })
    window.addEventListener('pagehide', leave)
    function leave() {
      if (failed || busy || state.expires <= Date.now()) return
      // Send a keepalive for confirmed state now, even when the browser may
      // not run another frame. Catch up again if the last batch lands in time.
      const last = flush()
      void backup.save(true)
      void last.then(() => {
        if (!failed) void backup.save(true)
      })
    }
  }
  function pending(value) {
    busy = button.disabled = back.disabled = value
    options.inert = value
  }
  async function login(provider) {
    if (busy) return
    pending(true)
    message.textContent = `Choose your ${label} account in ` + provider.name + '.'
    try {
      const owner = await provider.connect()
      if (!complete) track('restore')
      const instance = await farmFor(owner.wallet)
      const seed = crypto.getRandomValues(new Uint8Array(32))
      await verifyNetwork(rpc, { farm: true })
      const balance = await rpc(base, 'getBalance', owner.wallet, { commitment: 'confirmed' })
      if (!balance.value) throw Error('No SOL')
      message.textContent = 'Approve a 4-hour game session. Your wallet stays in control of SOL and NFTs.'
      const active = await instance.open(sessionSigner(seed), owner, complete)
      if (!active) throw Error()
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ seed: bs58.encode(seed), wallet: owner.wallet, provider: provider.name }),
      )
      sessionStorage.removeItem(tutorial)
      location.reload()
    } catch (e) {
      pending(false)
      if (e.message === 'First delivery required')
        message.textContent =
          'No farm found for this wallet. Start a new game and complete your first delivery.'
      else if (e.message === `Choose a ${label} account`)
        message.textContent = `Select a Solana ${label} account in ` + provider.name + ' and try again.'
      else if (/No SOL|insufficient/i.test(e.message)) {
        message.textContent = isDevnet
          ? 'Add test SOL to this Devnet wallet and try again.'
          : 'Add SOL to this Mainnet wallet and try again.'
        if (isDevnet && !options.querySelector('.faucet')) {
          const link = document.createElement('a')
          link.className = 'faucet'
          link.href = 'https://faucet.solana.com/'
          link.target = '_blank'
          link.rel = 'noopener noreferrer'
          link.textContent = 'Get free Devnet SOL'
          options.append(link)
        }
      } else message.textContent = `Session not confirmed. Check ${label} in your wallet and try again.`
    }
  }
  async function copyForJupiter(url) {
    const hint = `Tap the globe in Jupiter Mobile and paste the link. You’ll need a ${label} account.`
    try {
      await navigator.clipboard.writeText(url)
      message.textContent = 'Copied! ' + hint
    } catch {
      const input = document.createElement('input')
      input.readOnly = true
      input.setAttribute('aria-label', 'Game link')
      input.value = url
      message.textContent = 'Copy this link. ' + hint
      message.append(input)
      input.focus()
      input.select()
    }
  }
  function linkWardrobe() {
    if (!local || busy || failed || dialog.open) return
    lock(
      'Wardrobe · ' + label,
      isDevnet
        ? 'Connect to mint NFTs with test SOL. Your farm stays in this browser.'
        : 'Minting costs real SOL on Mainnet. Your farm stays in this browser.',
    )
    dialog.classList.add('shop-login')
    back.hidden = false
    back.textContent = 'Back to wardrobe'
    choose()
    return new Promise((resolve) => {
      dialog.addEventListener(
        'close',
        () => {
          dialog.classList.remove('shop-login')
          pickWallet = false
          resolve()
        },
        { once: true },
      )
    })
  }
  async function connectShop(provider) {
    if (busy) return
    pending(true)
    message.textContent = `Choose a ${label} account in ` + provider.name + '.'
    try {
      const owner = await provider.connect()
      await verifyNetwork(rpc)
      const next = await storeFor(owner.wallet)
      const link = { wallet: owner.wallet, provider: provider.name }
      sessionStorage.setItem(shopLinkKey, JSON.stringify(link))
      shop = next
      shopLink = link
      dialog.close()
    } catch {
      message.textContent = `Connection cancelled or unavailable. Choose a ${label} account and try again.`
    } finally {
      pending(false)
    }
  }
  function choose() {
    if (busy || failed) return
    const list = wallets()
    pickWallet = true
    dialog.classList.add('choosing')
    options.replaceChildren()
    const url = local
      ? location.origin + location.pathname + location.search
      : gameLink(location, complete) + (complete ? '' : '#restore')
    for (const brand of list) {
      const { name, provider, detected, icon } = brand
      const external = !detected && !provider && brand.browse
      const choice = document.createElement(external ? 'a' : 'button')
      choice.className = 'wallet-choice'
      const action = document.createElement('span')
      if (provider) {
        choice.classList.add('available')
        choice.onclick = () => (local ? connectShop(provider) : login(provider))
        action.textContent = 'Connect'
      } else if (detected) {
        choice.onclick = () => {
          message.textContent =
            name +
            ` is detected but cannot sign on ${label}. Switch to ${label} and check again, or choose another wallet.`
        }
        action.textContent = `${label} info`
      } else if (external) {
        choice.href = browseLink(brand, url)
        action.textContent = 'Open app ↗'
      } else {
        choice.onclick = () => copyForJupiter(url)
        action.textContent = 'Copy link'
      }
      if (icon) {
        const logo = document.createElement('img')
        logo.src = '/wallets/' + icon
        logo.alt = ''
        choice.append(logo)
      }
      choice.append(document.createTextNode(name), action)
      options.append(choice)
    }
    if (local && shopLink) {
      const unlink = document.createElement('button')
      unlink.textContent = 'Disconnect ' + shopLink.wallet.slice(0, 5) + '…' + shopLink.wallet.slice(-5)
      unlink.onclick = () => {
        sessionStorage.removeItem(shopLinkKey)
        shop = shopLink = undefined
        dialog.close()
      }
      options.append(unlink)
    }
    message.textContent = local
      ? 'You will review the price before signing.'
      : isDevnet
        ? 'Use a Devnet wallet with about 0.009 test SOL for setup. Sessions last 4 hours.'
        : 'Mainnet setup uses real SOL. Sessions last 4 hours.'
    $('connect-label').textContent = 'Check again'
    button.onclick = choose
  }
  function refreshWallets() {
    if (dialog.open && pickWallet) choose()
  }
  registry?.on('register', refreshWallets)
  registry?.on('unregister', refreshWallets)
  async function manage(op) {
    if (busy) return
    backup?.stop()
    clearInterval(heartbeat)
    pending(true)
    dialog.classList.add('saving')
    $('farmhand').disabled = true
    message.textContent = `Saving to Solana ${label}…`
    await flush()
    if (failed) return
    await flush(op)
    if (failed) return
    if (op === 3) sessionStorage.removeItem(storageKey)
    location.reload()
  }
  function welcome() {
    pickWallet = false
    lock('Waddle Farm', 'New games need a wallet after the first delivery. Demo progress stays in this tab.')
    dialog.classList.add('welcoming')
    dialog.onkeydown = (event) => {
      if (event.key === 'Escape') event.preventDefault()
    }
    button.hidden = true
    if (!$('farm-view').firstChild) $('farm-view').append(farmPanorama(roster, 0, true))
    $('sign-title').focus()
  }
  function open() {
    if (failed) return recover()
    stop()
    pickWallet = false
    if (wallet) {
      const { active } = state
      const hire = $('farmhand')
      const price = gardenHire[active]
      const coins = roster.coins
      lock(
        demo ? 'Demo farm' : 'My farm',
        demo
          ? 'Tap Demo Mode to visit open zones. Stand on a coin platform to hire help, upgrade or open new land.'
          : active < 2
            ? ''
            : 'Stand on a marked platform in ' + farms[active] + ' to spend farm coins.',
      )
      dialog.classList.add('managing')
      if ($('farm-view').dataset.zone !== String(active)) {
        $('farm-view').dataset.zone = active
        $('farm-view').replaceChildren()
        $('helper-art').replaceChildren()
        const { panorama, portrait } = farmPanelArt(roster, active)
        $('farm-view').append(panorama)
        if (portrait) $('helper-art').append(portrait)
      }
      $('farm-address').textContent = demo
        ? 'Demo Mode'
        : local
          ? 'Test wallet'
          : wallet.slice(0, 5) + '…' + wallet.slice(-5)
      $('farm-coins').textContent = coins.toLocaleString('en-US') + (coins === 1 ? ' coin' : ' coins')
      back.hidden = false
      back.setAttribute('aria-label', 'Back to farm')
      back.textContent = '×'
      button.hidden = local && !demo
      if (demo) {
        $('connect-label').textContent = 'Exit & reset demo'
        button.onclick = switchDemo
      } else if (!local) {
        $('connect-label').textContent = 'Save to Solana & sign out'
        button.onclick = () => manage(3)
      }
      if (active < 2) {
        hire.hidden = false
        function refresh() {
          const worker = onShift(state, 0)
          hire.disabled = worker || coins < price
          hire.classList.toggle('hired', worker)
          $('hire-title').textContent = worker ? 'On shift' : 'Hire · ' + shiftLabel
          $('hire-price').textContent = worker ? '⏱ ' + timeLeft(state, 0) : price + ' coins'
          $('hire-shortfall').textContent =
            !worker && coins < price ? 'Earn ' + (price - coins) + ' more' : ''
        }
        refresh()
        const timer = setInterval(refresh, 1000)
        dialog.addEventListener('close', () => clearInterval(timer), { once: true })
        hire.onclick = () => {
          dialog.close()
          walkToHire()
        }
      }
      message.textContent = demo
        ? 'Demo progress stays in this tab and never transfers to your wallet.'
        : (backup?.status() ??
          (active < 2
            ? 'Walk to the hire pad. Shifts run in real time, even while away. No auto-renewal.'
            : 'Local save · This browser only'))
    } else {
      lock(
        complete ? 'First delivery complete!' : 'Restore my farm',
        complete
          ? `Connect a Solana wallet to keep playing on ${label}.`
          : `Connect the same Solana wallet you used to save your farm on ${label}.`,
      )
      back.hidden = !!complete
      if (!tutorialStarted && !complete) {
        back.textContent = 'Back to start'
        const returnToStart = (event) => {
          event.preventDefault()
          if (!busy) welcome()
        }
        dialog.oncancel = returnToStart
        dialog.onkeydown = (event) => {
          if (event.key === 'Escape') returnToStart(event)
        }
      }
      choose()
      $('sign-title').focus()
    }
  }
  async function inventory() {
    if (!shop)
      return local && isDevnet
        ? { ids: [], shop: decodeShop(encodeShop(proposal)), claimed: [] }
        : { ids: [] }
    const [ids, settings, completed] = await Promise.all([
      shop.owned(),
      shop.settings(),
      local ? farmFor(shopLink.wallet).then((source) => source.committedTrucks()) : undefined,
    ])
    return { ids, shop: settings, claimed: await shop.claimed(settings), completed }
  }
  const initial = await inventory().catch(() => null)
  const account = {
    local,
    demo,
    async supply(action) {
      if (!wallet || failed || state.version !== 3) return
      await flush(16, action)
      if (!failed) return state
    },
    async unload(action) {
      if (!wallet || failed || state.version !== 3 || state.active !== 0) return
      await flush(15, action)
      if (!failed) return state
    },
    get state() {
      return state
    },
    async expand(action) {
      if (!wallet || failed || state.version < 3) return
      await flush(12, action)
      if (!failed) return state
    },
    async travel(destination) {
      if (!wallet || failed || state.version < 2) return
      await flush()
      if (failed) return
      await flush(7, destination)
      if (!failed) return state
    },
    async work(action) {
      const hand = action.zone !== undefined
      if (!wallet || failed || (!hand && state.active < 2)) return
      await flush(hand ? 11 : 10, action)
      if (!failed) return state
    },
    wallet,
    now,
    frameTime,
    record,
    initial,
    inventory,
    linkWardrobe,
    get shopWallet() {
      return shopLink?.wallet
    },
    async equip(character, look) {
      if (!wallet || failed || state.version < 2) return false
      const needed = requiredIds(character, look)
      const proofs = needed.length ? await shop?.proofs() : new Map()
      if (needed.some((id) => !proofs?.has(id))) return false
      const matches = () =>
        state.wardrobe?.character === character &&
        slots.every((slot) => state.wardrobe.looks[character]?.[slot] === look[slot])
      if (!matches()) await flush(14, { character, look, proofs })
      return !failed && matches()
    },
    async buy(items, pack) {
      if (!shopLink || !shop || failed) throw Error('Wallet required')
      const reward = items.find((item) => item.trucks)
      if (reward) {
        if (!local) {
          if ((state.truck?.completed ?? 0) < reward.trucks) throw Error('More full trucks required')
          await flush()
          await backup.save(true)
        }
        // Local/demo deliveries never count towards an on-chain NFT.
        const source = local ? await farmFor(shopLink.wallet) : farm
        if ((await source.committedTrucks()) < reward.trucks)
          throw Error('Save to Solana and reconnect, then claim in Wardrobe.')
      }
      const provider = wallets().find((w) => w.provider?.name === shopLink.provider)?.provider
      if (!provider) throw Error('Wallet unavailable')
      const owner = await provider.connect()
      if (owner.wallet !== shopLink.wallet) throw Error('Wrong wallet')
      await verifyNetwork(rpc)
      const existing = await shop.owned()
      if (items.some((item) => existing.includes(item.id))) throw Error('Refresh ownership')
      if (pack) await shop.buyPack(owner, pack)
      else await shop.buy(owner, items)
      return inventory()
    },
    init(characters, stopMovement, hireGuide) {
      walkToHire = hireGuide
      roster = characters
      stop = stopMovement
      hud.hidden = false
      hud.onclick = open
      hud.setAttribute('aria-label', demo ? 'Demo farm' : wallet ? 'My farm' : 'Sign in')
      hud.classList.toggle('linked', !!wallet && !demo)
      if (demo) document.body.classList.add('demo')
      back.onclick = () => (wallet || tutorialStarted ? dialog.close() : welcome())
      if (wallet) return
      $('play-demo').onclick = $('try-demo').onclick = () => {
        if (!busy) switchDemo()
      }
      $('restore-farm').onclick = open
      $('new-game').onclick = () => {
        track('trial')
        tutorialStarted = true
        dialog.close()
      }
      if (complete || restore) open()
      else welcome()
    },
    async settle() {
      if (wallet) return flush()
      complete = true
      sessionStorage.setItem(tutorial, 'done')
      return 16
    },
    finishTrial: open,
  }
  return account
}
