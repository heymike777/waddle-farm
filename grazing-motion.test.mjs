import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { grazingMotion } from './src/grazing-motion.js'

function grazer(sheep) {
  const base = new Group()
  const face = new Group()
  const muzzle = new Group()
  muzzle.position.set(0, sheep ? -0.073 : -0.138, sheep ? 0.32 : 0.284)
  face.add(muzzle)
  const feet = [-0.27, 0.27, -0.27, 0.27].map((z) => {
    const leg = new Group()
    leg.position.z = z
    return { leg, stem: new Group() }
  })
  return { base, face, muzzle, feet, pose: grazingMotion(base, new Group(), face, muzzle, feet, sheep) }
}

for (const kind of ['cows', 'sheep']) {
  const sheep = kind === 'sheep'
  test(kind + ' walk with planted hooves and return to the same patch without a jump', () => {
    const { base, feet, pose } = grazer(sheep)
    const planted = new Map()
    pose(0)
    const start = base.position.z
    for (let frame = 0; frame <= 14 * 60; frame++) {
      const before = base.position.z
      pose(frame / 60)
      assert.ok(Math.abs(base.position.z - before) < 0.005)
      for (const { leg } of feet) {
        if (leg.position.y > 0.28 + 1e-10) planted.delete(leg)
        else {
          const z = base.position.z + leg.position.z
          if (planted.has(leg)) assert.ok(Math.abs(z - planted.get(leg)) < 1e-9)
          planted.set(leg, z)
        }
      }
      assert.ok(planted.size >= 3)
    }
    assert.equal(base.position.z, start)
  })

  test(kind + ' stop, lower their muzzle to grass height, chew and raise their head', () => {
    const { base, face, muzzle, feet, pose } = grazer(sheep)
    pose(0)
    const start = base.position.z
    pose(4)
    const patch = base.position.z
    assert.ok(patch > start + 0.29)
    const bites = []
    for (let frame = 240; frame <= 540; frame++) {
      pose(frame / 60)
      assert.equal(base.position.z, patch)
      assert.ok(feet.every(({ leg }) => leg.position.y === 0.28))
      const nose = face.localToWorld(muzzle.position.clone())
      if (sheep) assert.ok(nose.y > 0.05 && nose.y < 0.13)
      else assert.ok(nose.y > 0.15 && nose.y < 0.23)
      bites.push(muzzle.position.x)
    }
    assert.ok(Math.max(...bites) - Math.min(...bites) > 0.02)
    pose(10.5)
    assert.equal(face.rotation.x, 0)
  })
}
