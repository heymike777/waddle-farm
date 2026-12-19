import { Group, Vector3 } from 'three'
import { shopper } from './src/shoppers.js'
import { farms } from './src/chapter.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { market, customerSpot } from './src/market.js'
import { customers } from './src/animals.js'
import { districtMarket } from './src/district.js'
import { shore } from './src/grounds.js'
import { rowDepth, creekHalfWidth } from './src/roads.js'

test('partial deliveries stay in the basket, including when the duck leaves', () => {
  const queue = market(customers.length)
  const first = queue.front()
  assert.equal(queue.send(0), true)
  assert.equal(queue.send(0.16), true)
  assert.equal(queue.remaining, 4)
  assert.equal(queue.land(0.43), 0)
  assert.equal(queue.land(0.59), 0)
  assert.equal(queue.pose(first, 25).received, 2)
  assert.equal(queue.remaining, 2)
  assert.equal(queue.send(25), true)
  assert.equal(queue.send(25.16), true)
  assert.equal(queue.send(25.32), false)
  assert.equal(queue.land(25.43), 0)
  assert.equal(queue.front(), first)
  assert.equal(queue.land(25.59), 16)
  assert.equal(queue.bubble(25.7), first)
  assert.equal(queue.pose(first, 26.4).received, 4)
  assert.ok(queue.pose(first, 26.4).z > customerSpot.z)
  assert.notEqual(queue.front(), first)
  assert.equal(queue.bubble(26.4), queue.front())
  assert.equal(queue.send(26.4), false)
  assert.equal(queue.remaining, 2)
  assert.equal(queue.pose(queue.front(), 27.1).x, customerSpot.x)
  assert.equal(queue.send(27.1), true)
  assert.equal(queue.pose(first, 30).received, 0)
})

test('customers rotate indefinitely, with varying orders and one payment per basket', () => {
  const queue = market(customers.length)
  let previous = 0
  for (let n = 0; n < 100; n++) {
    const start = n * 3
    assert.equal(queue.front().id, n % customers.length)
    const amount = queue.remaining
    assert.ok(amount >= 2 && amount <= (n < 3 ? 4 : 6))
    assert.notEqual(amount, previous)
    previous = amount
    for (let i = 0; i < amount; i++) assert.equal(queue.send(start + i * 0.15), true)
    assert.equal(queue.send(start + 0.9), false)
    for (let i = 0; i < amount; i++)
      assert.equal(queue.land(start + 1 + i * 0.05), i === amount - 1 ? 4 * amount : 0)
    assert.equal(queue.sales, n + 1)
  }
})
test('Potato orders retain their own queue, reserve throws and pay for a full order once', () => {
  const queue = market(customers.length, 0, 1, true)
  const first = queue.front()
  assert.ok(queue.potatoes)
  for (let i = 0; i < 3; i++) assert.ok(queue.send(i))
  assert.deepEqual([queue.land(3), queue.land(4), queue.land(5)], [0, 0, 24])
  assert.ok(first.potatoes)
  assert.ok(queue.potatoes)
  assert.ok(queue.send(7))
  assert.ok(queue.send(8))
  assert.equal(queue.land(9), 0)
  assert.equal(queue.land(10), 12)
  assert.ok(queue.potatoes)
})

test('mixed queues keep distinct buyers and valid basket targets across all Adventure zones', () => {
  for (const zone of farms.keys()) {
    const root = new Group()
    const queue = districtMarket(zone)
    const buyers = queue.customers.map(({ id }) => shopper(root, id, zone))
    const kinds = new Set(buyers.map((b) => b.kind))
    if (zone === 0) assert.deepEqual([...kinds], ['rabbit'])
    else {
      for (const kind of ['dog', 'bear', 'cat']) assert.ok(kinds.has(kind), farms[zone])
      assert.equal(kinds.size, customers.length)
    }
    for (let sale = 0; sale < buyers.length; sale++) {
      const c = queue.front()
      const buyer = buyers[c.id]
      const now = 5 * sale
      buyer.animate(now, queue.pose(c, now))
      const target = buyer.landing.getWorldPosition(new Vector3())
      assert.ok(target.distanceTo(new Vector3(customerSpot.x, 0, customerSpot.z)) < 1.6)
      queue.advance(now)
      buyer.animate(now + 1, queue.pose(c, now + 1))
      assert.ok(buyer.base.position.z > customerSpot.z)
    }
    root.updateMatrixWorld()
    root.traverse((node) => assert.ok(node.matrixWorld.elements.every(Number.isFinite)))
  }
})

test('the six-carrot line turns inland in both the tutorial and a restored market', () => {
  const restored = districtMarket(0, { sales: 5 })
  const standalone = market(customers.length, 5)
  for (const queue of [restored, standalone]) {
    assert.equal(queue.remaining, 6)
    const stops = queue.customers.map((_, i) =>
      queue.pose(queue.customers[(queue.front().id + i) % customers.length], 0),
    )
    assert.equal(stops[0].x, customerSpot.x)
    assert.ok(stops.at(-1).z < customerSpot.z)
    assert.ok(stops.every((stop, i) => !i || Math.hypot(stop.x - stops[i - 1].x, stop.z - stops[i - 1].z) > 1.4))
  }
})

test('customers and baskets stay on land while waiting, advancing and leaving on both banks', () => {
  const bank = rowDepth / 2 - creekHalfWidth - 0.06
  for (const zone of farms.keys()) {
    const queue = districtMarket(zone, { sales: 11 })
    const root = new Group()
    const buyers = queue.customers.map(({ id }) => shopper(root, id, zone))
    for (let sale = 0; sale < buyers.length; sale++) {
      const start = sale * 5
      queue.advance(start)
      const stops = new Set()
      for (let tick = 0; tick <= 40; tick++) {
        const now = start + tick / 10
        for (const c of queue.customers) {
          const pose = queue.pose(c, now)
          const buyer = buyers[c.id]
          buyer.animate(now, pose)
          const basket = buyer.landing.getWorldPosition(new Vector3())
          assert.ok(Math.abs(pose.z) + 1.1 < bank && pose.x + 0.65 < shore(pose.z), farms[zone])
          assert.ok(Math.abs(basket.z) + 0.8 < bank && basket.x + 0.45 < shore(basket.z), farms[zone])
          if (tick === 40) {
            assert.equal(pose.scale ?? 1, 1)
            stops.add(`${pose.x},${pose.z}`)
          }
        }
      }
      assert.equal(stops.size, buyers.length)
    }
  }
})
