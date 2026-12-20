// Devnet only. A dry run compares the checked-in proposal with the current PDA.
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { isDeepStrictEqual } from 'node:util'
import { rpc, storeFor, sessionSigner } from '../src/chain.js'
import { decodeShop, encodeShop, skinIds } from '../src/skin-store.js'
import { backendRpc } from './backend-rpc.mjs'
const config = JSON.parse(readFileSync(new URL('../skins.json', import.meta.url)))
const desired = decodeShop(encodeShop(config))
const admin = '8NZMiChYeGFhrZPSrVMacVXkgvMhK5RvAgQLBcZJUSLp'
if ((await rpc(backendRpc, 'getGenesisHash')) !== 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG')
  throw Error('Devnet required')
const shop = await storeFor(admin, backendRpc)
const current = await shop.settings()
console.log('Devnet shop', shop.configAddress)
console.log('Fee wallet', current?.feeWallet ?? 'not initialized', '→', desired.feeWallet)
for (const id of skinIds) {
  const old = current?.skins[id],
    next = desired.skins[id]
  if (!isDeepStrictEqual(old, next)) console.log(id, old ?? 'new', '→', next)
}
if (isDeepStrictEqual(current, desired)) console.log('Already up to date.')
else if (process.argv.includes('--apply')) {
  const path = process.env.SKIN_ADMIN_KEYPAIR || homedir() + '/.config/solana/devnet.json'
  const signer = sessionSigner(Uint8Array.from(JSON.parse(readFileSync(path))).slice(0, 32))
  console.log('Confirmed transaction', await shop.publish(signer, desired))
  if (!isDeepStrictEqual(await shop.settings(), desired)) throw Error('Configuration mismatch')
} else console.log('Preview only. Use --apply to publish on Devnet.')
