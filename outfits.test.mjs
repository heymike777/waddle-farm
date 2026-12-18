import { test } from 'node:test'
import assert from 'node:assert/strict'
import { catalog, slots, wardrobe } from './src/wardrobe.js'
import { encodeOutfit, decodeWardrobe } from './src/outfits.js'
import { localFarm } from './src/local-farm.js'
import { decodeFarm, chapterSize } from './src/chain.js'

const look = { hats: 'sprout', backpacks: 'exchange', glasses: 'round', effects: 'spark' }
const bare = { hats: 'none', backpacks: 'none', glasses: 'none', effects: 'none' }
const storage = () => {
  const values = new Map()
  return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) }
}

test('every hero and catalog entry round-trips independently through WD1', () => {
  const data = Buffer.alloc(chapterSize)
  data[0] = 3
  data.write('FD1', 273)
  data.write('FD1', 472)
  const decode = () => decodeFarm(data, '1'.repeat(32)).wardrobe
  assert.equal(decode(), undefined)
  data.write('WD1', 424)
  assert.deepEqual(encodeOutfit({ character: 'bonk', look }), [2, 3, 3, 2, 2])
  const looks = {}
  for (const { id: character } of catalog.characters) {
    for (const slot of slots)
      for (const { id } of catalog[slot]) {
        const outfit = { ...bare, [slot]: id }
        const [hero, h, b, g, e] = encodeOutfit({ character, look: outfit })
        data[427] = hero
        data.set([h | (b << 4), g | (e << 4)], 388 + 2 * (hero - 1))
        looks[character] = outfit
        assert.deepEqual(decode(), { character, looks })
      }
  }
  data[472] = 0
  assert.equal(decodeWardrobe(data), undefined)
  assert.equal(decodeWardrobe(data.subarray(0, 276)), undefined)
  assert.throws(() => encodeOutfit({ character: 'bonk', look: { ...look, hats: 'bogus' } }))
})

test('old preferences migrate once, rollup overrides local, ownership gates paid slots', () => {
  const store = storage()
  const guest = wardrobe(store, {})
  guest.apply('duck', bare)
  const profile = { wallet: 'test', owned: [] }
  assert.equal(wardrobe(store, profile).migrate, true)
  const synced = wardrobe(store, { ...profile, wardrobe: { character: 'bonk', looks: { bonk: look } } })
  assert.equal(synced.migrate, false)
  assert.equal(synced.character, 'bonk')
  assert.deepEqual(synced.outfit(), { ...look, hats: 'none' })
  synced.sync(['sprout'])
  assert.deepEqual(synced.outfit(), look)
  synced.sync([])
  assert.equal(synced.outfit().hats, 'none')
  assert.equal(wardrobe(store, {}).character, 'duck')
})

test('local wallet saves per-hero outfits, rejects stale or invalid changes and preserves gameplay', () => {
  const store = storage()
  const farm = localFarm(store)
  const original = farm.state
  const next = farm.update(original.rev, 14, { character: 'jupiter', look })
  assert.throws(() => farm.update(original.rev, 14, { character: 'bonk', look }))
  assert.throws(() => farm.update(next.rev, 14, { character: 'unknown', look }))
  farm.update(next.rev, 14, { character: 'duck', look: bare })
  const restored = localFarm(store).state
  assert.deepEqual(restored.wardrobe, { character: 'duck', looks: { jupiter: look, duck: bare } })
  assert.deepEqual(restored, { ...original, rev: original.rev + 2, wardrobe: restored.wardrobe })
})
