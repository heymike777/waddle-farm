import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Vector3 } from 'three'
import { duck } from './src/duck.js'
import { bonk } from './src/bonk.js'
import { carrotStack } from './src/cargo.js'

for (const [name, make, height] of [
  ['Duckling', duck, 0.103],
  ['BONK Dog', bonk, 0.15],
]) {
  test(name + ' keeps the supporting foot planted as weight shifts', () => {
    const hero = make(new Group())
    const pos = new Vector3()
    for (let i = 0; i < 120; i++) {
      const phase = (i * Math.PI) / 60
      hero.animate(phase / 14.6, phase, 1, 0, Math.sin(phase))
      const stance = Math.cos(phase) > 0 ? 0 : 1
      const ankle = hero.feet[stance].foot.getWorldPosition(pos).y
      assert.ok(Math.abs(ankle - height) < 1e-6)
      const raised = hero.feet[1 - stance].foot.getWorldPosition(pos).y
      assert.ok(raised >= ankle - 1e-6)
      if (i % 60 === 0) assert.ok(raised > ankle + 0.24)
    }
  })
}

for (const fps of [20, 30, 60, 120]) {
  test('the load bends, overshoots, and settles at ' + fps + ' fps', () => {
    const advance = carrotStack(10)
    const rack = { x: 2, y: 1.6, z: -1 }
    let velocity = 0,
      phase = 0,
      peak = 0,
      rebound = 0
    const dt = 1 / fps
    for (let i = 0; i < fps * 3; i++) {
      const t = i * dt
      const dir = t < 0.75 ? 1 : t < 1.5 ? -1 : 0
      velocity += (dir - velocity) * (1 - Math.exp(-dt * 17))
      const face = Math.PI / 2 - Math.min(Math.PI, Math.max(0, t - 0.75) * 14)
      phase += Math.abs(velocity) * 14.6 * dt
      const links = advance(dt, rack, velocity, 0, phase, Math.abs(velocity), face, t)
      assert.deepEqual(links[0].position, rack)
      for (let j = 1; j < links.length; j++) {
        const a = links[j - 1].position,
          b = links[j].position
        assert.ok(Math.abs(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) - 0.63) < 1e-6)
        assert.ok(b.y > a.y + 0.48)
      }
      if (t > 0.75 && t < 1.2) peak = Math.max(peak, links[3].position.x - rack.x)
      if (t > 1.5) rebound = Math.min(rebound, links[9].position.x - rack.x)
      if (t > 2.7) assert.ok(Math.abs(links[9].position.x - rack.x) < 0.01)
    }
    assert.ok(peak > 0.4 && peak < 0.75)
    assert.ok(rebound < -0.5)
  })
}
