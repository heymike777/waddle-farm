import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { route } from './src/estate.js'
import { across, offset } from './src/roads.js'
import { shopper } from './src/shoppers.js'
import { customerSpot, market } from './src/market.js'
import { fieldView, frameBudget, reducedShape } from './src/field-render.js'
import { bake, ball, box, cyl, ring, shade, disposeModel, geometry } from './src/toys.js'

const view = (x = 0, z = 0, quality = 0) => fieldView({ x, z }, 10, 10, Math.PI / 4, quality)
const count = (scene) => scene.children.reduce((sum, m) => sum + m.count, 0)

test('moving actors enter translated zones with their own colours and leave no parked instances', () => {
  const root = new T.Group(),
    scene = new T.Group()
  scene.position.set(20, 0, -30)
  const red = ball(root, 0xff0000, -10, 0, 0, 1)
  const blue = ball(root, 0x0000ff, 0, 0, 0, 1)
  const sync = bake(root, scene, true, true)
  assert.equal(count(scene), 0)
  sync(view(20, -30))
  assert.equal(count(scene), 1)
  const visibleColor = () => {
    const color = new T.Color()
    scene.children.find((m) => m.visible).getColorAt(0, color)
    return color.getHex()
  }
  assert.equal(visibleColor(), 0x0000ff)
  blue.position.y = -60
  red.position.x = 0
  sync(view(20, -30))
  assert.equal(count(scene), 1)
  assert.equal(visibleColor(), 0xff0000)
  sync(view())
  assert.equal(count(scene), 0)
  disposeModel(scene)
})

test('camera edges retain elevated crowns, rotated fences and shadows from outside the viewport', () => {
  const root = new T.Group(),
    scene = new T.Group()
  ball(root, 0xff0000, 0, 4, 10, 1)
  ball(root, 0xeeeeee, -6, 3, 0, 0.8)
  box(root, 0xffffff, 6, 0, 0, 0.2, 0.4, 4).rotation.y = Math.PI / 2
  ball(root, 0xeeeeee, 6, 3, 0, 0.8)
  shade(root, -9, 0, 0.5, 0.5)
  const sync = bake(root, scene, false, true)
  sync(view())
  assert.equal(count(scene), 3)
  sync(view(25))
  assert.equal(count(scene), 0)
  scene.position.x = 25
  sync(view(25))
  assert.equal(count(scene), 3)
  disposeModel(scene)
})

test('farm details share cheaper geometry at the edges while the centre retains its original shapes', () => {
  const root = new T.Group(),
    scene = new T.Group()
  const shapes = [
    ball(root, 0xffffff, 0, 0, 0, 0.18),
    cyl(root, 0xffffff, 0, 0, 0, 0.08, 0.15),
    box(root, 0xffffff, 0, 0, 0, 0.15, 0.15, 0.15),
    ring(root, 0xffffff, 0, 0, 0, 0.06, 0.01),
  ].map((o) => o.shape)
  const sync = bake(root, scene, false, true)
  const active = () => scene.children.filter((m) => m.visible)
  sync(view(3))
  assert.deepEqual(
    active().map((m) => m.geometry),
    shapes,
  )
  assert.ok(active().every((m) => m.castShadow))
  sync(view(3, 0, 2))
  assert.equal(count(scene), shapes.length)
  const vertices = (g) => g.index?.count ?? g.attributes.position.count
  active().forEach((m, i) => {
    assert.equal(m.geometry, reducedShape(shapes[i], geometry))
    assert.ok(vertices(m.geometry) < vertices(shapes[i]))
    assert.equal(m.castShadow, false)
  })
  sync(view(0, 0, 2))
  assert.deepEqual(
    active().map((m) => m.geometry),
    shapes,
  )
  disposeModel(scene)
})

test('painted shopper tails keep their shape and stripes at reduced detail', () => {
  const root = new T.Group()
  shopper(root, 0, 4)
  let tail
  root.traverse((part) => {
    if (part.finish === 'stripedTail') tail = part.shape
  })
  assert.ok(tail?.attributes.color)
  assert.equal(reducedShape(tail, geometry), tail)
})

test('lily pad cuts and partial water arcs keep their angles at reduced detail', () => {
  const arc = new T.TorusGeometry(1, 0.02, 5, 34, 4.14)
  const pad = new T.CylinderGeometry(1, 1, 0.15, 42, 1, false, 0.24, 5.8)
  assert.equal(reducedShape(arc, geometry).parameters.arc, 4.14)
  const reduced = reducedShape(pad, geometry).parameters
  assert.equal(reduced.thetaStart, 0.24)
  assert.equal(reduced.thetaLength, 5.8)
})

test('quality ignores pauses and isolated stalls, adapts to sustained load and recovers gradually', () => {
  const budget = frameBudget()
  const run = (fps, seconds) => {
    for (let i = 0; i < fps * seconds; i++) budget.sample(1 / fps)
  }
  run(60, 1)
  budget.sample(10)
  budget.sample(0.11)
  run(60, 1)
  assert.equal(budget.level, 0)
  run(30, 2)
  assert.equal(budget.level, 1)
  run(30, 4)
  assert.equal(budget.level, 2)
  run(60, 4)
  assert.equal(budget.level, 2)
  run(60, 4)
  assert.equal(budget.level, 1)
  run(60, 8)
  assert.equal(budget.level, 0)
})

test('deferred neighbours refresh when the camera moves and parked parent models never leak stale children', () => {
  const root = new T.Group()
  const scene = new T.Group()
  const cart = new T.Group()
  root.add(cart)
  ball(cart, 0xeeeeee, 0, 0, 0, 1)
  const sync = bake(root, scene, true, true)
  sync(view(), true)
  assert.equal(count(scene), 1)
  cart.position.y = -60
  sync(view())
  assert.equal(count(scene), 0)
  cart.position.set(20, 0, 0)
  sync(view(20), true)
  assert.equal(count(scene), 1)
  cart.scale.setScalar(0.001)
  sync(view(20))
  assert.equal(count(scene), 0)
  cart.scale.setScalar(1)
  sync(view(20))
  assert.equal(count(scene), 1)
  disposeModel(scene)
})

test('all ten queues retain a visible buyer when crossing a bridge changes the scene origin', () => {
  for (const zone of route) {
    const root = new T.Group()
    const scene = new T.Group()
    const buyer = shopper(root, 0, zone)
    const line = market(7)
    buyer.animate(1, line.pose(line.front(), 1))
    const sync = bake(root, scene, true, true)
    const { x, z } = customerSpot
    // Put the buyer near the far edge of a portrait viewport.
    const camera = (dz) => fieldView({ x, z: z + dz + 9 }, 8.4, 15.8, 0.73, 2)
    sync(camera(0))
    const visible = count(scene)
    assert.ok(visible > 0, 'missing buyer in zone ' + zone)
    const shift = offset(across(zone), zone)
    scene.position.z = shift.z
    sync(camera(shift.z))
    assert.equal(count(scene), visible)
    sync(view(50))
    assert.equal(count(scene), 0)
    sync(camera(shift.z), true)
    assert.equal(count(scene), visible)
    disposeModel(scene)
  }
})
