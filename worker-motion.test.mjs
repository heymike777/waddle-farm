import { test } from 'node:test'
import assert from 'node:assert/strict'
import { farmhand, stepHand, handAction } from './src/farmhand.js'
import { penHand, stepPenHand } from './src/pen-hands.js'
import { resolveWorkers, walkWorker } from './src/worker-motion.js'
import { penObstacles, penFences, resolveFences, missesPlayer } from './src/pen-fences.js'
import { plotAt, sale, saleRadius, speedLimit } from './src/rules.js'
import { feeder, basketBody } from './src/coop.js'
import { readStage, stageSize } from './src/chain.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const dt = 0.066
const stride = dt * speedLimit

test('a full-speed player stops at a resting beaver and can slide past without pushing it', () => {
  const h = farmhand({})
  const old = { ...h }
  const p = { x: h.x, z: h.z + 3 }
  for (let n = 0; n < 12; n++) {
    const prev = { ...p }
    p.z -= stride
    resolveWorkers(p, [h], [], prev, stride)
  }
  assert.ok(Math.abs(p.z - h.z - h.radius) < 1e-6)
  const prev = { ...p }
  p.x += 0.22
  p.z -= 0.21
  resolveWorkers(p, [h], [], prev, stride)
  assert.ok(p.x > prev.x && distance(p, h) >= h.radius - 1e-6)
  assert.deepEqual(h, old)
})

test('the player cannot squeeze through a keeper against a fence post', () => {
  const h = { ...penHand(0), x: -2.598, z: -3.193 }
  const prev = { x: -2.91, z: -2.295 }
  assert.ok(distance(prev, h) >= h.radius)
  const p = { x: -2.78, z: -2.68 }
  resolveWorkers(p, [h], penFences(2), prev, stride)
  assert.ok(distance(p, h) >= h.radius - 1e-6)
  assert.ok(distance(p, prev) <= stride)
  const checked = { ...p }
  resolveFences(checked, penFences(2))
  assert.ok(distance(p, checked) < 1e-6)
})

test('a loaded beaver detours around a player in the lane or at the counter and still delivers', () => {
  for (const player of [{ x: -1.35, z: 0.84 }, sale, { x: 0.4, z: 4.66 }, { x: -1.35, z: -1.4 }]) {
    const h = farmhand({ hand: { x: -1.35, z: -4, cargo: 1 } })
    let delivered = false
    for (let i = 0; i < 140; i++) {
      const before = { ...h }
      const plot = stepHand(h, dt, 1, () => false, player)
      assert.ok(missesPlayer(before, h, player, h.radius))
      assert.ok(distance(h, before) <= 3.35 * dt + 1e-6)
      if (plot === 20) {
        assert.ok(distance(h, sale) <= saleRadius)
        handAction(h, plot)
        delivered = true
        break
      }
    }
    assert.ok(delivered)
  }
})

test('a worker skips the plant underneath the player and can return after the player leaves', () => {
  const h = farmhand({})
  const player = plotAt(3)
  for (const expected of [7, 3]) {
    let action
    for (let i = 0; i < 150 && action === undefined; i++)
      action = stepHand(h, dt, 4, (j) => j === 3 || j === expected, expected === 7 ? player : null)
    assert.equal(action, expected)
    assert.ok(distance(h, plotAt(expected)) < 0.62)
    handAction(h, action)
  }
})

test('both pen roles reach valid contact points while avoiding the player and rails', () => {
  for (const zone of [2, 3]) {
    for (const [role, player, load, op, center, reach] of [
      [0, { x: -1.51, z: -2.07 }, 1, 15, feeder, 0.87],
      [1, { x: -0.4, z: 2.61 }, 0, 16, basketBody.b, 1.24],
      [1, sale, 4, 17, sale, 0.975],
    ]) {
      const h = penHand(role)
      Object.assign(h, { x: 0, z: -4 })
      const s = readStage(new Uint8Array(stageSize), 0, zone)
      s.jobs[role + 1] = load
      s.stalls[1] = 5
      let action
      for (let i = 0; i < 160 && !action; i++) {
        const prev = { ...h }
        action = stepPenHand(h, s, zone, dt, 100000 + i * 66, player)
        assert.ok(missesPlayer(prev, h, player, h.radius))
        const checked = { ...h }
        resolveFences(checked, penObstacles(zone))
        assert.ok(distance(h, checked) < 1e-6)
      }
      assert.equal(action?.op, op)
      assert.ok(distance(action, center) <= reach)
    }
  }
})

test('a moving player entering a planned path causes a detour without a speed burst', () => {
  const h = { x: 0, z: -4, angle: 0, phase: 0, radius: 0.82 }
  const target = { x: 0, z: 3 }
  const player = { x: 3, z: 0 }
  let done = false
  for (let i = 0; i < 80 && !done; i++) {
    player.x = Math.max(0, player.x - 0.3)
    const prev = { ...h }
    done = walkWorker(h, dt, 3.8, target, player, penFences(8))
    assert.ok(missesPlayer(prev, h, player, h.radius))
    assert.ok(distance(h, prev) <= dt * 3.8 + 1e-6)
  }
  assert.ok(done)
})
