import { test } from 'node:test'
import assert from 'node:assert/strict'
import { penFences, penRoute, resolveFences } from './src/pen-fences.js'
import { basket, feeder, nests } from './src/coop.js'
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
    basket,
    sale,
    plotAt(0),
    plotAt(19),
    { x: -4.65, z: 0.34 },
    { x: 4.65, z: 0.34 },
  ]
  for (const start of [...goals, { x: 0, z: 0.81 }, { x: -5.99, z: 0.34 }, { x: 5.99, z: 0.34 }]) {
    for (const goal of goals) {
      let a = start
      for (let b = penRoute(start, { ...goal }, coop); b; b = b.next) {
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.05))
        for (let i = 0; i <= steps; i++) {
          const x = a.x + ((b.x - a.x) * i) / steps,
            z = a.z + ((b.z - a.z) * i) / steps
          const p = { x, z }
          resolveFences(p, coop)
          assert.ok(Math.hypot(p.x - x, p.z - z) < 1e-6)
        }
        a = b
      }
      assert.equal(a.x, goal.x)
      assert.equal(a.z, goal.z)
    }
  }
})
