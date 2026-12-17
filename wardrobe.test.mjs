import { test } from 'node:test'
import assert from 'node:assert/strict'
import { wardrobe, catalog, slots } from './src/wardrobe.js'
import { Group } from 'three'
import { jupiter } from './src/jupiter.js'
import { duck } from './src/duck.js'
import { bonk } from './src/bonk.js'

test('old character choice, independent outfits and shared purchases survive a reload', () => {
  const values = new Map([['pocket-harvest.character', 'bonk']])
  const storage = { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) }
  const w = wardrobe(storage)
  assert.equal(w.character, 'bonk')
  const draft = w.outfit()
  draft.hats = 'sprout'
  draft.glasses = 'shades'
  assert.equal(w.outfit().hats, 'none')
  assert.equal(w.quote(draft).cost, 20)
  assert.equal(w.apply('bonk', draft, 20), false)
  for (let i = 0; i < 24; i++) w.earn()
  assert.equal(w.apply('bonk', draft), false)
  assert.equal(w.coins, 24)
  assert.ok(w.apply('bonk', draft, 20))
  const next = wardrobe(storage)
  assert.equal(next.coins, 4)
  assert.deepEqual(next.outfit(), draft)
  assert.equal(next.outfit('duck').hats, 'straw')
  assert.ok(next.apply('duck', { ...next.outfit('duck'), hats: 'sprout' }))
  assert.equal(next.coins, 4)
  assert.equal(next.outfit('bonk').glasses, 'shades')
})
test('unavailable or invalid storage still allows free items', () => {
  for (const storage of [undefined, { getItem: () => '{' }]) {
    const w = wardrobe(storage)
    assert.equal(w.coins, 0)
    assert.ok(w.apply('duck', { ...w.outfit(), glasses: 'round' }))
    assert.equal(w.outfit().glasses, 'round')
  }
})
for (const make of [duck, bonk, jupiter])
  test(make.name + ' can wear every item and keeps the same cargo anchor', () => {
    const defaults = wardrobe().outfit(make.name)
    const pose = (look) => {
      const hero = make(new Group(), look)
      hero.animate(4, 1, 1, 0.1, 0.4)
      hero.base.updateMatrixWorld()
      hero.base.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
      return hero.rack.matrixWorld.elements
    }
    const rack = pose(defaults)
    for (const slot of slots)
      for (const { id } of catalog[slot]) {
        assert.deepEqual(pose({ ...defaults, [slot]: id }), rack)
      }
  })
