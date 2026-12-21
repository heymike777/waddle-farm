import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog, wardrobe } from './src/wardrobe.js'
import {
  packs,
  decodeShop,
  encodeShop,
  ruleBytes,
  skinIds,
  activeSkinIds,
  requiredIds,
} from './src/skin-store.js'
import proposal from './skins.json' with { type: 'json' }

test('wire IDs, program, catalogue and Core metadata agree for every non-starter skin', () => {
  const program = readFileSync('program/src/skins.rs', 'utf8')
  const rows = Array.from(program.matchAll(/^\s*\("([\w-]+)", "([^"]+)"\),$/gm), (m) => m.slice(1))
  assert.deepEqual(
    rows.map(([id]) => id),
    skinIds,
  )
  assert.deepEqual(new Set(activeSkinIds), new Set(skinIds.filter((id) => !proposal.skins[id].retired)))
  for (const [id, name] of rows) {
    const metadata = JSON.parse(readFileSync('public/nft/' + id + '.json'))
    assert.equal(metadata.name, name)
    if (activeSkinIds.includes(id)) assert.equal(catalog.characters.find((c) => c.id === id).name, name)
    assert.equal(metadata.image, 'https://pocket-harvest-tau.vercel.app/nft/' + id + '.png')
    const png = readFileSync('public/nft/' + id + '.png')
    assert.equal(png.readUInt32BE(16), 512)
    assert.equal(png.readUInt32BE(20), 512)
  }
})
test('on-chain price proposal round trips and rejects invalid or ambiguous rules', () => {
  const bytes = encodeShop(proposal)
  const shop = decodeShop(bytes)
  assert.deepEqual(encodeShop(shop), bytes)
  assert.equal(shop.feeWallet, proposal.feeWallet)
  for (const id of skinIds) {
    assert.deepEqual(
      shop.skins[id],
      proposal.skins[id].retired ? { retired: true } : { trucks: 0, ...proposal.skins[id] },
    )
  }
  for (const r of [
    { lamports: 0 },
    { lamports: 1, trucks: 1 },
    { lamports: -4 },
    { lamports: 0, trucks: 65536 },
    { lamports: 0.1 },
    { lamports: 1e12 + 1 },
  ]) {
    assert.throws(() => ruleBytes(r))
  }
  assert.throws(() => decodeShop(bytes.slice(0, -1)))
  assert.throws(() => encodeShop({ ...proposal, feeWallet: '11111111111111111111111111111111' }))
  assert.throws(() => encodeShop({ ...proposal, skins: {} }))
})
test('23 paid figures cost half a SOL each, with a free starter and a truck reward', () => {
  const shop = decodeShop(encodeShop(proposal))
  const w = wardrobe(null, { wallet: 'test', shop })
  assert.equal(catalog.characters.length, 25)
  assert.deepEqual(w.quote(w.outfit('duck')).items, [])
  assert.deepEqual(shop.skins.loader, { lamports: 0, trucks: 3 })
  for (const id of activeSkinIds.filter((id) => id !== 'loader')) {
    assert.equal(w.quote(w.outfit(id), id).cost, 500_000_000, id)
  }
})
test('retired characters keep their slots and old saves safely fall back to Duckling', () => {
  for (const [id, hero] of [
    ['ecosystem-call', 17],
    ['simon', 22],
  ]) {
    assert.equal(skinIds[hero - 2], id)
    assert.deepEqual(proposal.skins[id], { retired: true })
    const shop = { ...proposal, skins: { ...proposal.skins, [id]: { lamports: 1000000 } } }
    const w = wardrobe(null, { wallet: 'test', owned: [id], wardrobe: { character: id }, shop })
    assert.equal(w.character, 'duck')
    assert.equal(w.offer(id, 65535).blocked, 'Unavailable')
    assert.throws(() => w.quote(w.outfit(), id), /Invalid character/)
  }
})
test('only Duckling can be worn without a skin asset even with forged saved preferences', () => {
  for (const id of activeSkinIds) {
    const w = wardrobe(null, { wallet: 'test', wardrobe: { character: id }, shop: proposal })
    assert.equal(w.character, 'duck')
    assert.equal(w.apply(id, w.outfit(id)), false)
    assert.equal(w.quote(w.outfit(id), id, 65535).items[0].id, id)
    w.sync([id])
    assert.equal(w.character, id)
    w.sync([])
    assert.equal(w.character, 'duck')
    assert.ok(w.apply('duck', w.outfit('duck')))
  }
  assert.deepEqual(
    requiredIds('loader', { hats: 'sprout', backpacks: 'jet', glasses: 'shades', effects: 'wings' }),
    ['loader', 'sprout', 'jet', 'shades', 'wings'],
  )
})
test('skip preserves the zero-price offer, transfer removes wear permission without another free claim', () => {
  const shop = { ...proposal, skins: { ...proposal.skins, loader: { lamports: 0, trucks: 3 } } }
  const create = () => wardrobe(null, { wallet: 'test', shop })
  const w = create(),
    look = w.outfit('loader')
  assert.equal(w.quote(look, 'loader', 2).blocked, '2 / 3 trucks')
  const unlocked = create().quote(look, 'loader', 3)
  assert.equal(unlocked.blocked, undefined)
  assert.equal(unlocked.cost, 0)
  assert.equal(unlocked.items.length, 1)
  assert.equal(w.apply('loader', look), false)
  w.sync(['loader'], shop, ['loader'])
  assert.ok(w.apply('loader', look))
  w.sync([], shop, ['loader'])
  assert.equal(w.character, 'duck')
  assert.equal(w.quote(look, 'loader', 8).blocked, 'Already claimed')
  assert.equal(wardrobe(null, { wallet: 'test' }).quote(look, 'loader', 3).blocked, 'Store offline')
})

test('pack totals, members and individual prices stay distinct', () => {
  const w = wardrobe(null, { wallet: 'test', shop: proposal })
  assert.deepEqual(
    packs.map((p) => [p.id, p.name, p.price, p.items.map((i) => i.id)]),
    [
      [1, 'Danger Valley', 1_250_000_000, ['stitches', 'oracle', 'sol', 'blaze']],
      [2, 'Penguins', 950_000_000, ['pudgy-blue', 'pudgy-pink', 'pengu']],
    ],
  )
  for (const pack of packs) {
    w.sync([])
    const { total, blocked, feeWallet } = w.packOffer(pack)
    assert.equal(total, pack.items.length * 500_000_000)
    assert.equal(blocked, undefined)
    assert.equal(feeWallet, proposal.feeWallet)
    w.sync([pack.items[0].id])
    assert.ok(w.packOffer(pack).blocked)
    w.sync(pack.items.map((i) => i.id))
    assert.equal(w.packOffer(pack).blocked, 'Owned')
    w.sync([], { ...proposal, skins: { ...proposal.skins, [pack.items[0].id]: { retired: true } } })
    assert.equal(w.packOffer(pack).blocked, 'Unavailable')
    w.sync([], proposal)
  }
})
