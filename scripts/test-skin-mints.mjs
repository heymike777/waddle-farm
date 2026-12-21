// Integration smoke test against a private, disposable validator. Never signs on Devnet.
import bs58 from 'bs58'
import { spawn } from 'node:child_process'
import { mkdtempSync, writeFileSync, openSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { program, storeFor, farmFor, sessionSigner, rpc, chapterSize } from '../src/chain.js'
import { encodeShop, packs } from '../src/skin-store.js'
import proposal from '../skins.json' with { type: 'json' }
const url = 'http://127.0.0.1:18897'
const buyer = sessionSigner(),
  wallet = buyer.wallet
const shop = await storeFor(wallet, url)
const farm = await farmFor(wallet, url, url)
const session = sessionSigner()
const root = mkdtempSync(join(tmpdir(), 'harvest-core-'))
const log = openSync(join(root, 'validator.log'), 'w')
console.log('Validator output', root)
const fixture = (pubkey, data, owner = program) => {
  const path = join(root, pubkey + '.json')
  writeFileSync(
    path,
    JSON.stringify({
      pubkey,
      account: {
        owner,
        lamports: 1000000000,
        executable: false,
        rentEpoch: 0,
        data: [Buffer.from(data).toString('base64'), 'base64'],
      },
    }),
  )
  return ['--account', pubkey, path]
}
const snapshot = Buffer.alloc(chapterSize)
snapshot[0] = 3
snapshot.set(bs58.decode(wallet), 1)
snapshot.set(bs58.decode(session.wallet), 33)
snapshot.writeBigInt64LE(BigInt(Date.now() + 3600000), 65)
snapshot.write('FD1', 273)
snapshot.write('FD1', 472)
snapshot.writeUInt16LE(3, 183)
const fees = sessionSigner().wallet
const config = {
  ...proposal,
  feeWallet: fees,
  skins: {
    ...proposal.skins,
    loader: { lamports: 0, trucks: 3 },
    phantom: { lamports: 0, trucks: 7 },
  },
}
const child = spawn(
  'solana-test-validator',
  [
    '--ledger',
    join(root, 'ledger'),
    '--bind-address',
    '127.0.0.1',
    '--rpc-port',
    '18897',
    '--faucet-port',
    '18899',
    '--gossip-port',
    '18900',
    '--mint',
    wallet,
    '--url',
    'devnet',
    '--clone-upgradeable-program',
    'CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d',
    '--upgradeable-program',
    program,
    'test-results/validator-sbf/harvest.so',
    wallet,
    ...fixture(shop.configAddress, encodeShop(config)),
    ...fixture(farm.farm, snapshot),
    ...fixture(session.wallet, Buffer.alloc(0), '11111111111111111111111111111111'),
    ...fixture(fees, Buffer.alloc(0), '11111111111111111111111111111111'),
  ],
  { stdio: ['ignore', log, log] },
)
const balance = async (key) => (await rpc(url, 'getBalance', key, { commitment: 'confirmed' })).value
try {
  for (let n = 0; n < 65; n++) {
    if (child.exitCode !== null) throw Error('Local validator exited')
    if (await balance(wallet).catch(() => 0)) break
    await delay(1000)
  }
  assert.ok(await balance(wallet))
  assert.equal((await shop.settings()).feeWallet, fees)
  await delay(2400)
  await shop.bootstrap(buyer)
  const mint = (id, price, trucks = 0, feeWallet = fees) =>
    shop.buy(buyer, [{ id, price, trucks, feeWallet }])
  const reject = async (...args) =>
    assert.rejects(mint(...args), /custom program error|invalid instruction data/i)
  await reject('bonk', 1000000)
  await reject('bonk', 500_000_000, 0, wallet)
  await reject('phantom', 0, 7)
  const start = await balance(wallet),
    before = await balance(fees)
  await mint('bonk', 500_000_000)
  const paid = await balance(wallet)
  assert.equal((await balance(fees)) - before, 500_000_000)
  await mint('loader', 0, 3)
  const free = await balance(wallet)
  assert.equal(await balance(fees), before + 500_000_000)
  assert.deepEqual((await shop.owned()).sort(), ['bonk', 'loader'])
  assert.deepEqual(await shop.claimed(await shop.settings()), ['loader'])
  await reject('loader', 0, 3)
  const proofs = await shop.proofs()
  const look = { hats: 'none', backpacks: 'crate', glasses: 'none', effects: 'none' }
  const equip = (proofs) => farm.update(session, 0, 14, { character: 'loader', look, proofs })
  await assert.rejects(
    equip(new Map([['loader', proofs.get('bonk')]])),
    /custom program error|invalid instruction data/i,
  )
  const state = await equip(proofs)
  assert.equal(state.wardrobe.character, 'loader')
  assert.equal(state.truck.completed, 3)
  console.log('Core proofs and session equip OK')
  console.log(
    'Paid debit',
    start - paid,
    'reward debit',
    paid - free,
    'fee wallet',
    (await balance(fees)) - before,
  )
  const startPacks = await balance(fees)
  const ducks = { ...packs[0], feeWallet: fees }
  for (const change of [
    { id: 99 },
    { price: 1 },
    { feeWallet: wallet },
    { items: ducks.items.slice(0, 3) },
    { items: [...ducks.items.slice(0, 3), packs[1].items[0]] },
  ]) {
    await assert.rejects(
      shop.buyPack(buyer, { ...ducks, ...change }),
      /custom program error|invalid instruction data/i,
    )
    assert.equal(await balance(fees), startPacks)
    assert.deepEqual((await shop.owned()).sort(), ['bonk', 'loader'])
  }
  for (const pack of packs) {
    const previous = await balance(fees)
    await shop.buyPack(buyer, { ...pack, feeWallet: fees })
    assert.equal((await balance(fees)) - previous, pack.price)
    const minted = await shop.proofs()
    for (const item of pack.items) assert.ok(minted.has(item.id))
    assert.equal(new Set(pack.items.map((item) => minted.get(item.id))).size, pack.items.length)
    console.log(pack.name, pack.items.length, 'Core assets, payment', pack.price)
  }
  assert.equal((await shop.owned()).length, 9)
} finally {
  if (child.exitCode === null) child.kill('SIGTERM')
}
