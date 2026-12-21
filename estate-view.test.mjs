import { test } from 'node:test'
import assert from 'node:assert/strict'
import { route, unlocked } from './src/estate.js'
import { estateView, visibleZone, followDepth } from './src/estate-view.js'
import { across, adjacent, bridgeX, offset, rowDepth, south } from './src/roads.js'
import { laneZ } from './src/grounds.js'

const screens = [
  [8.4, 18.18, 0.73],
  [22, 11.85, 0.56],
  [36, 11.85, 0.56],
]

test('Changing the active farm preserves the visible map across every road and bridge', () => {
  for (const i of route) {
    for (const next of [adjacent(i, 0), adjacent(i, 1), across(i)]) {
      if (next === undefined) continue
      const delta = offset(i, next)
      const focus = { x: delta.z ? bridgeX : delta.x / 2, z: delta.z ? delta.z / 2 - 1 : laneZ - 1 }
      for (const screen of screens) {
        const before = estateView(i, focus, ...screen)
        const after = estateView(next, { x: focus.x - delta.x, z: focus.z - delta.z }, ...screen)
        const seen = (view) => route.filter((k) => visibleZone(view, k))
        assert.deepEqual(seen(before), seen(after))
        assert.ok(visibleZone(before, i) && visibleZone(before, next))
      }
    }
  }
})

test('Bridge framing is continuous in both directions and normal in the fields', () => {
  for (const z of [rowDepth / 2 - 0.01, rowDepth / 2, rowDepth / 2 + 0.01]) {
    assert.ok(Math.abs(followDepth(z, true) - followDepth(z - rowDepth, true) - rowDepth) < 1e-10)
  }
  assert.equal(followDepth(3, true), followDepth(3, false))
})

test('A corner can show both banks of two farms without loading the entire estate', () => {
  const view = estateView(1, { x: bridgeX, z: rowDepth / 2 }, ...screens[1])
  for (const i of [1, adjacent(1, 0), across(1), across(adjacent(1, 0))]) assert.ok(visibleZone(view, i))
  assert.ok(!visibleZone(view, route[4], 3.5))
  const state = { fields: route.map(() => ({})), frontier: 4 }
  for (const i of route.filter(south)) {
    assert.equal(unlocked(state, i), false)
    state.frontier++
    assert.ok(unlocked(state, i) && unlocked(state, across(i)))
  }
})

test('Tall scenery enters before its base and stays cached just outside the frame', () => {
  const view = estateView(0, { x: 0, z: -2 }, ...screens[1])
  assert.ok(view.near < rowDepth - 9.5)
  assert.ok(visibleZone(view, across(0)))
  const out = { ...view, near: rowDepth - 9.5 - 5 * view.rise - 1 }
  assert.ok(!visibleZone(out, across(0)))
  assert.ok(visibleZone(out, across(0), 3.5))
})
