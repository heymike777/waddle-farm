import test from 'node:test'
import assert from 'node:assert/strict'
import { bounds, places, location, crossings } from './src/map-layout.js'
import { adjacent, across, south, rowDepth, bridgeX } from './src/roads.js'
import { span, laneZ } from './src/grounds.js'
import { pads, route } from './src/estate.js'
import { dock } from './src/truck.js'

const point = (id) => places.find((p) => p.id === id)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8)

test('the map covers all ten farms, the workshop and the dock in the same orientation as walking', () => {
  assert.equal(places.length, 12)
  assert.equal(new Set(places.map((p) => p.id)).size, places.length)
  for (const p of places) {
    assert.ok(p.x > bounds.x && p.x < bounds.x + bounds.width)
    assert.ok(p.z > bounds.z && p.z < bounds.z + bounds.height)
  }
  for (const id of route) {
    const p = point(id)
    assert.equal(p.x, point(across(id)).x)
    assert.equal(point(across(id)).z - p.z, south(id) ? -rowDepth : rowDepth)
    const east = adjacent(id, true)
    if (east !== undefined) {
      near(point(east).x - p.x, span)
      near(location(id, { x: span / 2, z: laneZ }).x, location(east, { x: -span / 2, z: laneZ }).x)
    }
    const here = location(id, { x: -1.33, z: 3.72 })
    assert.equal(here.id, id)
    near(here.x, p.x - 1.33)
    near(here.z, p.z + 3.72)
  }
  assert.equal(location(0, pads[0]).id, 'shop')
  assert.deepEqual(location(0, dock), point('dock'))
})

test('the map opens the same bridge shortcuts as the farm expands', () => {
  const fields = route.map(() => ({}))
  for (let frontier = 0; frontier < route.length; frontier++) {
    const bridges = crossings({ fields, frontier })
    assert.equal(bridges.length, Math.max(0, frontier - 4))
    for (const id of route.slice(5, frontier + 1)) {
      const north = location(across(id), { x: bridgeX, z: rowDepth / 2 })
      const southEnd = location(id, { x: bridgeX, z: -rowDepth / 2 })
      assert.ok(bridges.includes(north.x))
      assert.equal(north.x, southEnd.x)
      assert.equal(north.z, southEnd.z)
    }
  }
})
