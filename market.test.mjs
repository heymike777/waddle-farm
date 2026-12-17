import { test } from 'node:test'
import assert from 'node:assert/strict'
import { market, customerSpot } from './src/market.js'
import { customers } from './src/animals.js'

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
test('Hills alternate crops, reserve throws and pay for a full order once', () => {
  const queue = market(customers.length, 0, 1, true)
  const first = queue.front()
  assert.ok(queue.potatoes)
  assert.ok(queue.canPick(0, 2))
  assert.ok(!queue.canPick(2, 0))
  assert.ok(!queue.canPick(0, 3))
  for (let i = 0; i < 3; i++) assert.ok(queue.send(i))
  assert.ok(!queue.canPick(0, 0))
  assert.deepEqual([queue.land(3), queue.land(4), queue.land(5)], [0, 0, 24])
  assert.ok(first.potatoes)
  assert.ok(!queue.potatoes)
  assert.ok(queue.canPick(2, 1))
  assert.ok(!queue.canPick(0, 0))
  assert.ok(queue.send(7))
  assert.ok(queue.send(8))
  assert.equal(queue.land(9), 0)
  assert.equal(queue.land(10), 8)
  assert.ok(queue.potatoes)
})
