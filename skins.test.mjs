import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog, wardrobe } from './src/wardrobe.js'
import { decodeShop, encodeShop, ruleBytes, skinIds, requiredIds } from './src/skin-store.js'
import proposal from './skins.json' with { type: 'json' }

test('wire IDs, program, catalogue and Core metadata agree for every non-starter skin', () => {
  const program = readFileSync('program/src/skins.rs', 'utf8')
  const rows = Array.from(program.matchAll(/^\s*\("([\w-]+)", "([^"]+)"\),$/gm), (m) => m.slice(1))
  assert.deepEqual(
    rows.map(([id]) => id),
    skinIds,
  )
  assert.deepEqual(new Set(skinIds), new Set(catalog.characters.slice(1).map((c) => c.id)))
  for (const [id, name] of rows) {
    const metadata = JSON.parse(readFileSync('public/nft/' + id + '.json'))
    assert.equal(metadata.name, name)
    assert.equal(catalog.characters.find((c) => c.id === id).name, name)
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
    assert.deepEqual(shop.skins[id], { trucks: 0, ...proposal.skins[id] })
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
test('only Duckling can be worn without a skin asset even with forged saved preferences', () => {
  for (const id of skinIds) {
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
