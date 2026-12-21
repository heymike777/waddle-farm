import { loadValley } from './src/valley.js'
import { test } from 'node:test'
import { Vector3 } from 'three'
import assert from 'node:assert/strict'
import { wardrobe, catalog, slots } from './src/wardrobe.js'
import { makeHero } from './src/studio.js'
import { disposeModel } from './src/toys.js'

await loadValley()

test('Core ownership grants shared access, never spends coins and follows transfers', () => {
  const values = new Map([['pocket-harvest.character', 'bonk']])
  const storage = { getItem: (k) => values.get(k), setItem: (k, v) => values.set(k, v) }
  const farm = { coins: 24, wallet: 'test' }
  const w = wardrobe(storage, farm)
  const draft = { ...w.outfit(), hats: 'sprout', glasses: 'shades' }
  assert.equal(w.quote(draft).cost, 3000000)
  assert.equal(w.apply('bonk', draft), false)
  const owned = ['bonk', 'sprout', 'shades']
  w.sync(owned)
  assert.ok(w.apply('bonk', draft))
  assert.equal(w.coins, 24)
  const next = wardrobe(storage, { ...farm, owned })
  assert.deepEqual(next.outfit(), draft)
  assert.ok(next.apply('duck', { ...next.outfit('duck'), hats: 'sprout' }))
  next.sync(['shades'])
  assert.equal(next.outfit().hats, 'straw')
  assert.equal(next.outfit('bonk').hats, 'none')
  assert.equal(next.outfit('bonk').glasses, 'shades')
  assert.equal(wardrobe(storage, farm).outfit('bonk').glasses, 'none')
  assert.ok(!values.get('pocket-harvest.wardrobe.v2.test').includes('coins'))
})
test('unavailable or invalid storage still allows free items', () => {
  for (const storage of [undefined, { getItem: () => '{' }]) {
    const w = wardrobe(storage)
    assert.equal(w.coins, 0)
    assert.ok(w.apply('duck', { ...w.outfit(), glasses: 'round' }))
    assert.equal(w.outfit().glasses, 'round')
  }
})
for (const { id: character, name } of catalog.characters)
  test(name + ' can wear every item and keeps the same cargo anchor', () => {
    const defaults = wardrobe().outfit(character)
    const pose = (look) => {
      const hero = makeHero(character, look)
      hero.animate(4, 1, 1, 0.1, 0.4)
      hero.base.updateMatrixWorld()
      hero.base.traverse((o) => assert.ok(o.matrixWorld.elements.every(Number.isFinite)))
      disposeModel(hero.graphics)
      return hero.rack.matrixWorld.elements
    }
    const rack = pose(defaults)
    for (const slot of slots)
      for (const { id } of catalog[slot]) {
        assert.deepEqual(pose({ ...defaults, [slot]: id }), rack)
      }
  })

test('Danger Valley Ducks keep their own outfits and Oracle has four animated arms', () => {
  const values = new Map()
  const storage = { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) }
  const w = wardrobe(storage)
  const ducks = catalog.characters.filter((c) => c.collection === 'Danger Valley Ducks')
  assert.equal(ducks.length, 4)
  for (const { id } of ducks) {
    const hero = makeHero(id, w.outfit(id))
    assert.equal(hero.arms.length, id === 'oracle' ? 4 : 2)
    hero.animate(0, 0, 0, 0, 0)
    hero.sync()
    // Follow a real point at the end of each arm in torso coordinates.
    const { skin } = hero
    const { position, skinIndex } = skin.geometry.attributes
    const hands = hero.arms.map(({ shoulder, elbow }) => {
      const joint = skin.skeleton.bones.indexOf(elbow ?? shoulder)
      assert.ok(joint >= 0)
      let tip = -1,
        reach = 0
      const point = new Vector3()
      for (let i = 0; i < position.count; i++) {
        if (skinIndex.getY(i) !== joint) continue
        const distance = point.fromBufferAttribute(position, i).distanceTo(shoulder.position)
        if (distance > reach) {
          reach = distance
          tip = i
        }
      }
      assert.ok(tip >= 0)
      return () => shoulder.parent.worldToLocal(skin.getVertexPosition(tip, new Vector3()))
    })
    const rest = hands.map((sample) => sample())
    if (id === 'sol') {
      for (const hand of rest) assert.ok(hand.y < hero.feet[0].hip.position.y)
      for (const direction of [-1, 1]) {
        hero.animate(0, (direction * Math.PI) / 2, 1, 0, 0)
        hero.sync()
        hands.forEach((sample, i) => {
          const travel = sample().z - rest[i].z
          assert.ok(travel * direction * hero.arms[i].side < -0.18, 'Each arm should swing opposite its leg')
        })
      }
    }
    hero.animate(1, 1, 1, 0, 0.4)
    hero.sync()
    hands.forEach((sample, i) => assert.ok(sample().distanceTo(rest[i]) > 0.001))
    disposeModel(hero.graphics)
    const outfit = w.outfit(id)
    if (id === 'stitches') outfit.glasses = 'round'
    if (id === 'oracle') outfit.backpacks = 'orbit'
    if (id === 'sol') outfit.hats = 'straw'
    if (id === 'blaze') outfit.effects = 'spark'
    assert.ok(w.apply(id, outfit))
  }
  const saved = wardrobe(storage)
  assert.equal(saved.character, 'blaze')
  for (const { id } of ducks) assert.deepEqual(saved.outfit(id), w.outfit(id))
  assert.equal(saved.outfit('oracle').hats, 'none')
  assert.equal(saved.outfit('sol').hats, 'straw')
})
