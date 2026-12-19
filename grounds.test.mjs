import test from 'node:test'
import assert from 'node:assert/strict'
import { farmBounds, laneZ, laneHalfWidth, shore, span, verge } from './src/grounds.js'
import { workshopBounds, bridge } from './src/workshop.js'
import { bankFence, bridgeBounds, bridgeX, rowDepth, south } from './src/roads.js'
import { buildSites, station, windmills } from './src/work-sites.js'
import { penObstacles, resolveFences, penRoute } from './src/pen-fences.js'
import { landPad, pads } from './src/estate.js'
import { sale, plotAt } from './src/rules.js'

function move(stage, x, z, open = true, oldX = x) {
  const p = { x, z }
  farmBounds(p, oldX, stage, open)
  if (stage === 0) workshopBounds(p, oldX, true)
  return p
}

test('all ten farms have a clear outer walk and keep every plot and platform in bounds', () => {
  for (let stage = 0; stage < 10; stage++) {
    const points = [sale, landPad, ...buildSites[stage], ...Array.from({ length: 20 }, (_, i) => plotAt(i))]
    if (stage < 2) points.push(pads[1])
    for (const { x, z } of points) assert.deepEqual(move(stage, x, z), { x, z })
    // Walk down the western verge and across the meadow without entering a pad.
    for (let z = -8.5; z < 8; z += 0.1) {
      const p = move(stage, -6.4, z)
      resolveFences(p, penObstacles(stage))
      assert.deepEqual(p, { x: -6.4, z })
      for (const pad of points) assert.ok(Math.hypot(pad.x - p.x, pad.z - p.z) > 1)
    }
    for (let x = -6.4; x < -2; x += 0.1) assert.deepEqual(move(stage, x, 8), { x, z: 8 })
    if (stage) assert.deepEqual(move(stage, 6.4, -7.5), { x: 6.4, z: -7.5 })
    assert.ok(move(stage, 2.4, 9).z < 6)
  }
})

test('both river fences keep players inland and leave bridges, lanes and the workshop accessible', () => {
  for (let stage = 0; stage < 10; stage++) {
    const dir = south(stage) ? -1 : 1
    for (const open of [false, true]) {
      const atFence = { x: south(stage) ? 1.05 : -3, z: dir * 8.52 }
      bridgeBounds(atFence, atFence.z, stage, open)
      assert.ok(atFence.z * dir < bankFence - 0.45)
      const crossing = { x: bridgeX, z: dir * (rowDepth / 2 + 0.05) }
      bridgeBounds(crossing, dir * (rowDepth / 2 - 0.05), stage, open)
      farmBounds(crossing, bridgeX, stage, true, true, open)
      assert.equal(crossing.z * dir > rowDepth / 2, open)
    }
    for (const { x, z } of [...buildSites[stage], sale, landPad, { x: verge, z: laneZ }]) {
      const p = { x, z }
      bridgeBounds(p, z, stage, true)
      assert.deepEqual(p, { x, z })
    }
  }
  for (const x of [12.9, 20.3]) {
    const p = { x, z: 2 }
    bridgeBounds(p, p.z, 0, true)
    assert.deepEqual(p, { x, z: 2 })
  }
})

test('crossings stay on the road and do not bypass locked land', () => {
  for (let stage = 0; stage < 9; stage++) {
    assert.equal(move(stage, -span, laneZ, false, -verge).x, -verge)
    assert.equal(move(stage, -span, 4, true, -verge).x, -verge)
    assert.equal(move(stage + 1, span, -4, true, verge).x, verge)
    const west = move(stage, -span, laneZ)
    assert.ok(west.x < -span / 2)
    const entry = move(stage + 1, west.x + span, 2.1)
    assert.ok(entry.x > verge && entry.x < span / 2)
    assert.equal(entry.z, laneZ + laneHalfWidth)
    const east = move(stage + 1, span, laneZ)
    assert.ok(east.x > span / 2)
    assert.equal(move(stage, east.x - span, laneZ).x, east.x - span)
  }
})

test('the river blocks movement but the bridge, workshop and loading dock remain accessible', () => {
  for (let z = -8.6; z < -1; z += 0.1) assert.ok(move(0, 6, z, true, 5).x < shore(z) - 1)
  for (let x = 5; x < bridge.x; x += 0.1) assert.deepEqual(move(0, x, laneZ), { x, z: laneZ })
  assert.deepEqual(move(0, 13.45, -1.35), { x: 13.45, z: -1.35 })
  assert.deepEqual(move(0, 20.3, 1.75), { x: 20.3, z: 1.75 })
})

test('opening the eastern path at the mill allows detours around both towers to their decks', () => {
  const obstacles = penObstacles(4, { upgrades: [1] })
  assert.equal(penObstacles(4, { upgrades: [0] }).length, 1)
  for (const [j, tower] of windmills.entries()) {
    const deck = j ? buildSites[4][0] : station(4, 2)
    const start = { x: 6, z: tower.z }
    let next = penRoute(start, { ...deck }, obstacles)
    assert.ok(next.next)
    while (next.next) next = next.next
    assert.deepEqual(next, deck)
    const p = { x: tower.x, z: tower.z }
    resolveFences(p, obstacles)
    assert.ok(Math.hypot(p.x - tower.x, p.z - tower.z) >= tower.radius - 1e-6)
  }
})
