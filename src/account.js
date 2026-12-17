import { getWallets } from '@wallet-standard/app'
import bs58 from 'bs58'

const $ = (id) => document.getElementById(id)
const dialog = $('account')
const message = $('sign-status')
const options = $('wallets')
const button = $('connect')
const hud = $('wallet')
const back = $('wallet-back')
const registry = getWallets()
const offline = location.protocol === 'file:'

async function request(op, input = {}) {
  const res = await fetch('/api/farm', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op, ...input }),
    signal: AbortSignal.timeout(15000),
    keepalive: true,
  })
  if (!res.ok) throw Object.assign(new Error('Farm request failed'), { status: res.status })
  return res.json()
}

function wallets() {
  const list = registry
    .get()
    .filter(
      (w) =>
        w.features['standard:connect'] &&
        w.features['solana:signMessage'] &&
        w.chains.some((c) => c.startsWith('solana:')),
    )
  const providers = list.map((w) => ({
    name: w.name,
    async connect() {
      const { accounts } = await w.features['standard:connect'].connect()
      const account = accounts.find(
        (a) => a.chains.some((c) => c.startsWith('solana:')) && a.features.includes('solana:signMessage'),
      )
      if (!account) throw Error()
      return {
        wallet: account.address,
        async sign(message) {
          const [result] = await w.features['solana:signMessage'].signMessage({ account, message })
          return result.signature
        },
      }
    },
  }))
  const phantom = window.phantom?.solana || window.solana
  if (!providers.length && phantom?.isPhantom && phantom.signMessage)
    providers.push({
      name: 'Phantom',
      async connect() {
        const { publicKey } = await phantom.connect()
        return {
          wallet: publicKey.toString(),
          sign: async (data) => (await phantom.signMessage(data, 'utf8')).signature,
        }
      },
    })
  return providers
}

function lock(title, detail) {
  $('sign-title').textContent = title
  $('sign-detail').textContent = detail
  message.textContent = ''
  options.replaceChildren()
  button.hidden = false
  back.hidden = true
  if (!dialog.open) dialog.showModal()
  dialog.oncancel = (e) => {
    if (back.hidden || button.disabled) e.preventDefault()
  }
}

function recover() {
  lock('Farm paused', 'Reload to return to your last confirmed save.')
  button.disabled = false
  button.textContent = 'Reload farm'
  button.onclick = () => location.reload()
}

export async function connectFarm() {
  // The downloaded playtest file is an isolated sandbox, with no server access.
  if (offline) return { offline: true, record() {}, save: async () => true }
  const handoff = new URLSearchParams(location.hash.slice(1)).get('trial')
  if (handoff) history.replaceState(null, '', location.pathname)
  let session
  try {
    session = await request('session', { trial: handoff })
  } catch {
    recover()
    return null
  }
  const { wallet, state, trial, now } = session
  let rev = session.rev
  const start = performance.now()
  let busy = false,
    pickWallet = false,
    complete = session.complete
  const actions = []
  let saving = Promise.resolve(state?.profile.coins),
    timer,
    failed = false
  function fail() {
    failed = true
    recover()
  }
  // Send ordered batches, including any in-flight harvest before its delivery.
  function flush() {
    clearTimeout(timer)
    if (wallet && actions.length) {
      const batch = actions.splice(0)
      saving = saving
        .then(async () => {
          if (failed) return
          const data = await request('play', { wallet, rev, actions: batch })
          rev = data.rev
          return data.coins
        })
        .catch(fail)
    }
    return saving
  }
  function record(type, player, frame, plot) {
    if (failed || (!wallet && type !== 'give')) return
    const at = Math.round(now + frame - start)
    actions.push({ type, x: player.x, z: player.z, plot, at })
    if (wallet) {
      clearTimeout(timer)
      timer = setTimeout(flush, 200)
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void flush()
  })
  async function save(character, look, cost) {
    if (!wallet) return !cost
    actions.push({ type: 'outfit', character, look, cost })
    await flush()
    return !failed
  }
  let roster, stop
  function pending(value) {
    busy = button.disabled = back.disabled = value
    for (const choice of options.querySelectorAll('button')) choice.disabled = value
  }
  async function login(provider) {
    pending(true)
    message.textContent = 'Choose your Solana account in ' + provider.name + '.'
    try {
      const { wallet, sign } = await provider.connect()
      const challenge = await request('challenge', { wallet })
      message.textContent = 'Approve the sign-in message in your wallet.'
      const signature = await sign(new TextEncoder().encode(challenge.message))
      await request('login', {
        wallet,
        trial,
        signature: bs58.encode(signature),
        freeLook: roster.freeLook(),
      })
      location.reload()
    } catch (e) {
      pending(false)
      if (e.status === 428) {
        message.textContent = 'New wallet? Complete the first delivery to start your farm.'
        if (complete) {
          button.textContent = 'Play first delivery'
          button.onclick = () => location.reload()
        }
      } else
        message.textContent =
          e.status === 401
            ? 'Signature expired or invalid. Please try again.'
            : 'Sign-in didn’t finish. Please try again.'
    }
  }
  function choose(auto = false) {
    if (busy || failed) return
    const list = wallets()
    pickWallet = true
    options.replaceChildren()
    if (list.length === 1 && auto) return login(list[0])
    button.hidden = true
    for (const provider of list) {
      const choice = document.createElement('button')
      choice.textContent = provider.name
      choice.onclick = () => login(provider)
      options.append(choice)
    }
    message.textContent = list.length
      ? 'Choose a Solana wallet.'
      : 'Open in Phantom on mobile or install a Solana wallet extension.'
    if (!list.length) {
      const url = location.origin + location.pathname + '#trial=' + trial
      const link = document.createElement('a')
      link.href =
        'https://phantom.com/ul/browse/' +
        encodeURIComponent(url) +
        '?ref=' +
        encodeURIComponent(location.origin)
      link.textContent = 'Open in Phantom'
      options.append(link)
      button.hidden = false
      button.textContent = 'Check again'
    }
  }
  registry.on('register', () => {
    if (dialog.open && pickWallet) choose()
  })
  function open() {
    stop()
    pickWallet = false
    if (wallet) {
      lock('My farm', wallet)
      back.hidden = false
      button.textContent = 'Sign out'
      button.onclick = async () => {
        pending(true)
        await flush()
        if (failed) return
        try {
          await request('logout')
          location.reload()
        } catch {
          fail()
        }
      }
    } else {
      lock(
        complete ? 'First delivery complete!' : 'Welcome back!',
        complete
          ? 'Connect a Solana wallet to save your farm and keep playing.'
          : 'Sign in to restore your farm. New players can start with a free delivery.',
      )
      back.hidden = !!complete
      button.textContent = 'Connect Wallet'
      button.onclick = () => choose(true)
    }
    message.textContent = wallet
      ? 'Progress is saved to this wallet.'
      : 'Sign a message only. No fees or transfers.'
  }
  return {
    state,
    now,
    wallet,
    record,
    save,
    init(characters, stopMovement) {
      roster = characters
      stop = stopMovement
      hud.hidden = false
      hud.onclick = open
      hud.setAttribute('aria-label', wallet ? 'My farm' : 'Sign in')
      hud.classList.toggle('linked', !!wallet)
      back.onclick = () => dialog.close()
      if (complete || (handoff && !wallet)) open()
    },
    async settle() {
      if (wallet) return flush()
      try {
        const result = await request('trial', { actions, trial })
        complete = true
        return result.coins
      } catch {
        fail()
      }
    },
    finishTrial: open,
  }
}
