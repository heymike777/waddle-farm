import { chain, label, network } from './network.js'
const signFeature = 'solana:signTransaction'

// Browse links open the game in the wallet's browser. Only Wallet Standard
// providers that explicitly advertise the selected chain can request a signature.
const brands = [
  { name: 'Phantom', icon: 'phantom.svg', browse: 'https://phantom.com/ul/browse/' },
  { name: 'Jupiter', icon: 'jupiter.svg' },
  { name: 'Solflare', icon: 'solflare.svg', browse: 'https://solflare.com/ul/v1/browse/' },
  { name: 'Backpack', icon: 'backpack.png', browse: 'https://backpack.app/ul/v1/browse/' },
]

function provider(w) {
  if (!w.features['standard:connect'] || !w.features[signFeature] || !w.chains.includes(chain)) return null
  return {
    name: w.name,
    async connect() {
      const { accounts } = await w.features['standard:connect'].connect()
      const account = accounts.find((a) => a.chains.includes(chain) && a.features.includes(signFeature))
      if (!account) throw Error('Choose a ' + label + ' account')
      return {
        wallet: account.address,
        async sign(transaction) {
          const [result] = await w.features[signFeature].signTransaction({ account, chain, transaction })
          return result.signedTransaction
        },
      }
    },
  }
}

export function walletChoices(registered) {
  const available = registered.map((w) => ({
    label: w.name.replace(/\s+(?:mobile|wallet|extension)(?: wallet)?$/i, '').toLowerCase(),
    provider: provider(w),
  }))
  const choices = brands.map((brand) => {
    const matches = available.filter((w) => w.label === brand.name.toLowerCase())
    return { ...brand, detected: matches.length > 0, provider: matches.find((w) => w.provider)?.provider }
  })
  for (const w of available) {
    if (w.provider && !brands.some((b) => b.name.toLowerCase() === w.label)) {
      choices.push({ name: w.provider.name, provider: w.provider })
    }
  }
  return choices.sort((a, b) => Number(!!b.provider) - Number(!!a.provider))
}

const loopback = (hostname) => ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
export function useTestWallet({ hostname, search }) {
  return loopback(hostname) && new URLSearchParams(search).get('wallet') !== network.id
}

export function gameLink(location, complete) {
  const { origin, pathname, hostname } = location
  const mode = loopback(hostname) && !useTestWallet(location) ? '?wallet=' + network.id : ''
  return origin + pathname + mode + (complete ? '#delivery' : '')
}

export function browseLink(brand, game) {
  return brand.browse + encodeURIComponent(game) + '?ref=' + encodeURIComponent(new URL(game).origin)
}
