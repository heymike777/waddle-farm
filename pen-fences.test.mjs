import { test } from 'node:test'
import assert from 'node:assert/strict'
import { penFences, penObstacles, penRoute, resolveFences } from './src/pen-fences.js'
import { basket, basketBody, atBasket, feeder, nests } from './src/coop.js'
import { sale, speedLimit, plotAt } from './src/rules.js'

const coop = penFences(2)
const step = speedLimit * 0.066

test('every rail stops a full-speed player from either side, including at the posts', () => {
  for (const stage of [2, 3, 5, 6, 8]) {
    const fences = penFences(stage)
    for (const { a, b } of fences) {
      const length = Math.hypot(b.x - a.x, b.z - a.z)
      for (const t of [0, 0.2, 0.5, 0.8, 1])
        for (const sign of [-1, 1]) {
          const x = a.x + (b.x - a.x) * t,
            z = a.z + (b.z - a.z) * t
          const nx = (sign * (b.z - a.z)) / length,
            nz = (sign * (a.x - b.x)) / length
          const p = { x: x + nx, z: z + nz }
          for (let i = 0; i < 8; i++) {
            p.x -= nx * step
            p.z -= nz * step
            resolveFences(p, fences)
            assert.ok((p.x - x) * nx + (p.z - z) * nz > 0.5)
          }
        }
    }
  }
})

test('wall contact permits sliding and legacy saves on a post are pushed clear', () => {
  const p = { x: -3.24, z: 1 }
  resolveFences(p, coop)
  assert.ok(Math.abs(p.z - 1) < 1e-8)
  assert.ok(p.x > -3)
  const post = { ...coop[0].b }
  resolveFences(post, coop)
  assert.ok(Math.hypot(post.x - coop[0].b.x, post.z - coop[0].b.z) > 0.5)
  assert.equal(penFences(0).length, 0)
  assert.equal(penFences(1).length, 0)
})

test('tap routes from both roads reach all nests, trough, wheat, basket and market without crossing rails', () => {
  const goals = [
    feeder,
    ...nests,
    { x: basket.x + 1.53, z: basket.z - 0.29 },
    { x: basket.x, z: basket.z + 1.21 },
    { x: basket.x - 1.6, z: basket.z },
    sale,
    plotAt(0),
    plotAt(19),
    { x: -4.65, z: 0.34 },
    { x: 4.65, z: 0.34 },
  ]
  const obstacles = penObstacles(2)
  for (const start of [...goals, { x: 0, z: 0.81 }, { x: -5.99, z: 0.34 }, { x: 5.99, z: 0.34 }]) {
    for (const goal of goals) {
      let a = start
      for (let b = penRoute(start, { ...goal }, obstacles); b; b = b.next) {
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05))
        for (let i = 0; i <= steps; i++) {
          const x = a.x + ((b.x - a.x) * i) / steps,
            z = a.z + ((b.z - a.z) * i) / steps
          const p = { x, z }
          resolveFences(p, obstacles)
          assert.ok(Math.hypot(p.x - x, p.z - z) < 1e-6)
        }
        a = b
      }
      assert.equal(a.x, goal.x)
      assert.equal(a.z, goal.z)
    }
  }
})

test('empty and full baskets block a sprint from every exposed side, including old saves', () => {
  const { a, b, radius } = basketBody
  function gap(p) {
    return Math.hypot(p.x - Math.max(a.x, Math.min(p.x, b.x)), p.z - basket.z)
  }
  for (const zone of [2, 3]) {
    const walls = penObstacles(zone)
    const old = { ...basket }
    resolveFences(old, walls)
    assert.ok(gap(old) >= radius - 1e-6)
    for (let i = 0; i < 32; i++) {
      const x = Math.cos((i * Math.PI) / 16),
        z = Math.sin((i * Math.PI) / 16)
      const p = { x: basket.x + x * 2.7, z: basket.z + z * 2.7 }
      resolveFences(p, walls)
      for (let j = 0; j < 10; j++) {
        p.x -= x * step
        p.z -= z * step
        resolveFences(p, walls)
        assert.ok(gap(p) >= radius - 1e-6)
      }
    }
  }
  const emptyLane = { ...basket }
  resolveFences(emptyLane, penObstacles(1))
  assert.deepEqual(emptyLane, basket)
})
test('pickup matches the rollup boundary along both handles and the long sides', () => {
  for (const [x, z, dx, dz] of [
    [0.4, 3.73, 0.001, 0],
    [-2.8, 3.73, -0.001, 0],
    [-1.2, 2.49, 0, -0.001],
    [-1.2, 4.97, 0, 0.001],
  ]) {
    assert.ok(atBasket({ x, z }))
    assert.ok(!atBasket({ x: x + dx, z: z + dz }))
  }
})
