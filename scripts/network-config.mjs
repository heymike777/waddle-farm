import bs58 from 'bs58'
import devnet from '../src/networks/devnet.json' with { type: 'json' }
import mainnet from '../src/networks/mainnet.json' with { type: 'json' }

function checkURL(value, field, id) {
  const url = URL.canParse(value) && new URL(value)
  const other = id === 'devnet' ? 'mainnet' : 'devnet'
  if (
    !url ||
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    (url.hostname + url.pathname).toLowerCase().includes(other)
  ) {
    throw Error('Invalid ' + id + ' ' + field)
  }
}

// Only build-time selection. Never pass the env object through to Vite define.
export function networkConfig(mode, env, profile = mode === 'mainnet' ? mainnet : devnet) {
  if (!['development', 'test', 'production', 'devnet', 'mainnet'].includes(mode))
    throw Error('Unknown Waddle Farm build mode')
  const live = mode === 'mainnet'
  const id = live ? 'mainnet' : 'devnet'
  if (live && env.VERCEL) throw Error('Vercel is pinned to Devnet during judging')
  if (profile.id !== id || profile.genesis !== (live ? mainnet : devnet).genesis)
    throw Error('Unexpected Solana network profile')
  const rpc = (live ? env.MAINNET_FRONTEND_RPC_URL : env.FRONTEND_RPC_URL)?.trim() || profile.rpc
  const keys = ['program', 'shopAdmin', 'treasury', 'validator']
  const missing = [...keys, 'metadata', 'rollup'].filter((key) => !profile[key])
  if (!rpc) missing.push('frontend RPC')
  if (missing.length) throw Error(profile.label + ' profile incomplete: ' + missing.join(', '))
  for (const key of keys) {
    const value = profile[key]
    if (
      !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value) ||
      bs58.decode(value).length !== 32 ||
      value === '1'.repeat(32) ||
      (live && keys.some((name) => value === devnet[name]))
    )
      throw Error('Invalid ' + id + ' ' + key)
  }
  checkURL(rpc, 'frontend RPC', id)
  checkURL(profile.rollup, 'rollup', id)
  checkURL(profile.metadata, 'metadata', id)
  if (
    !profile.metadata.endsWith('/') ||
    (live && (profile.legacyMetadata.length || profile.metadata === devnet.metadata))
  )
    throw Error('Invalid ' + id + ' metadata')
  return { ...profile, rpc }
}
