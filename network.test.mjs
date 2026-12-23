import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'vite'
import bs58 from 'bs58'
import { networkConfig } from './scripts/network-config.mjs'
import { assertHost, chain, network, storageKeyFor, verifyNetwork } from './src/network.js'
import devnet from './src/networks/devnet.json' with { type: 'json' }
import mainnet from './src/networks/mainnet.json' with { type: 'json' }
import { base, program, rollup } from './src/chain.js'

const publicURL = 'https://frontend.example.invalid'
const liveURL = 'https://mainnet.example.invalid'
const env = { FRONTEND_RPC_URL: publicURL, MAINNET_FRONTEND_RPC_URL: liveURL, BACKEND_RPC_URL: 'private' }
const key = (n) => bs58.encode(new Uint8Array(32).fill(n))
const fixture = {
  ...mainnet,
  program: key(2),
  validator: key(3),
  shopAdmin: key(4),
  treasury: key(5),
  rollup: 'https://er.example.invalid',
  metadata: 'https://assets.example.invalid/nft/',
}

test('Devnet farm and wallet identities stay compatible through judging', () => {
  assert.equal(chain, 'solana:devnet')
  assert.equal(base, devnet.rpc)
  assert.equal(program, '2s5yq8Yt8ow1G9Wy7wtmH6NeVJoNA1HcJLZDHjTxVnvW')
  assert.equal(rollup, 'https://devnet-eu.magicblock.app')
  assert.equal(network.validator, 'MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e')
  assert.equal(network.shopAdmin, '8NZMiChYeGFhrZPSrVMacVXkgvMhK5RvAgQLBcZJUSLp')
  assert.equal(network.treasury, network.shopAdmin)
  assert.equal(storageKeyFor('local.v1'), 'pocket-harvest.local.v1')
  assertHost('waddle.farm')
  for (const mode of ['production', 'development', 'devnet', 'test']) {
    assert.deepEqual(networkConfig(mode, { ...env, VERCEL: '1' }), { ...devnet, rpc: publicURL })
  }
  assert.throws(() => networkConfig('production', { FRONTEND_RPC_URL: liveURL }), /Invalid devnet/)
  assert.throws(() => networkConfig('mainet', env), /Unknown/)
})

test('incomplete or mixed Mainnet settings never fall back to Devnet', async () => {
  assert.throws(() => networkConfig('mainnet', env), /profile incomplete/)
  assert.throws(() => networkConfig('mainnet', { ...env, VERCEL: '1' }, fixture), /pinned/)
  assert.throws(() => networkConfig('mainnet', { FRONTEND_RPC_URL: publicURL }, fixture), /frontend RPC/)
  for (const field of ['program', 'validator', 'treasury', 'shopAdmin', 'metadata', 'rollup', 'genesis'])
    assert.throws(() => networkConfig('mainnet', env, { ...fixture, [field]: devnet[field] }))
  await assert.rejects(
    build({ mode: 'mainnet', build: { write: false }, logLevel: 'silent' }),
    /profile incomplete|pinned/,
  )
})

test('farm setup checks the Solana chain and the pinned ER validator, store requires only L1', async () => {
  const calls = []
  const rpc = async (url, method) => {
    calls.push([url, method])
    return url === base ? devnet.genesis : { identity: devnet.validator }
  }
  await verifyNetwork(rpc)
  assert.deepEqual(calls, [[base, 'getGenesisHash']])
  calls.length = 0
  await verifyNetwork(rpc, { farm: true })
  assert.deepEqual(calls, [
    [base, 'getGenesisHash'],
    [rollup, 'getIdentity'],
  ])
  await assert.rejects(
    verifyNetwork(async () => mainnet.genesis),
    /Devnet network mismatch/,
  )
  await assert.rejects(
    verifyNetwork(async (url) => (url === base ? devnet.genesis : { identity: key(9) }), { farm: true }),
    /mismatch/,
  )
})

test('offline Mainnet fixture isolates the wallet, host, RPC and browser saves', async () => {
  const config = networkConfig('mainnet', env, fixture)
  const [{ output }] = await build({
    configFile: false,
    logLevel: 'silent',
    define: { 'import.meta.env.WADDLE_PROFILE': JSON.stringify(config) },
    build: { write: false, lib: { entry: 'src/network.js', formats: ['es'] } },
  })
  const { code } = output.find(({ isEntry }) => isEntry)
  const live = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
  assert.equal(live.chain, 'solana:mainnet')
  assert.equal(live.network.rpc, liveURL)
  assert.equal(live.network.program, fixture.program)
  assert.equal(live.storageKeyFor('wardrobe.v2.guest'), 'pocket-harvest.mainnet.wardrobe.v2.guest')
  for (const host of ['waddle.farm', 'www.waddle.farm', 'waddle-farm.vercel.app'])
    assert.throws(() => live.assertHost(host), /reserved/)
  await assert.rejects(
    live.verifyNetwork(async () => devnet.genesis),
    /Mainnet network mismatch/,
  )
  await live.verifyNetwork(
    async (url) => (url === liveURL ? mainnet.genesis : { identity: fixture.validator }),
    { farm: true },
  )
})
