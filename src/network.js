import devnet from './networks/devnet.json' with { type: 'json' }

// Plain Node tools and isolated offline playtests always use Devnet.
export const network = import.meta.env?.WADDLE_PROFILE ?? devnet
export const isDevnet = network.id === 'devnet'
export const label = network.label
export const chain = 'solana:' + network.id

// Retain the original Devnet keys for the judges' existing sessions.
export function storageKeyFor(suffix) {
  return 'pocket-harvest.' + (isDevnet ? '' : network.id + '.') + suffix
}

export function assertHost(hostname) {
  if (!isDevnet && /(^|\.)(waddle\.farm|vercel\.app)\.?$/i.test(hostname))
    throw Error('This host is reserved for Devnet')
}

export async function verifyNetwork(rpc, { farm = false, endpoint = network.rpc } = {}) {
  const [genesis, identity] = await Promise.all([
    rpc(endpoint, 'getGenesisHash'),
    farm && rpc(network.rollup, 'getIdentity'),
  ])
  // The ER has its own ledger. Check the same validator the program delegates to.
  if (genesis !== network.genesis || (farm && identity?.identity !== network.validator))
    throw Error(label + ' network mismatch')
}
