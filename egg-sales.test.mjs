import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Vector3 } from 'three'
import { eggSales } from './src/coop-art.js'
import { cargoModels } from './src/bag-display.js'
import { cargoLayout } from './src/cargo.js'
import { shopper } from './src/shoppers.js'
import { districtMarket } from './src/district.js'
import { eggLabel } from './src/coop.js'
import { throwDuration } from './src/market.js'

const state = (sales, n = 0) => ({ sales, flags: 2, delivered: [n, 0, 0] })

function setup(before) {
  const root = new Group()
  const queue = districtMarket(2, before)
  const buyer = queue.front()
  const panda = shopper(new Group(), buyer.id, 2)
  panda.animate(1, queue.pose(buyer, 1))
  const shoppers = { [buyer.id]: panda }
  const worker = new Group()
  worker.position.set(1, 0.62, 4)
  const sales = eggSales(root, worker)
  return { root, sales, queue, buyer, shoppers, worker }
}

test('eggs fly one by one from a mixed backpack into the original buyer’s moving basket', () => {
  const before = state(2)
  const { root, sales, queue, buyer, shoppers } = setup(before)
  const bag = cargoModels(new Group())
  const counts = Array(14).fill(0)
  counts[1] = 2
  counts[2] = 7
  const items = cargoLayout(counts)
  const links = items.map((_, j) => ({ position: new Vector3(1, 2 + j * 0.6, 4), pitch: 0, tilt: 0 }))
  bag.draw(items, counts, links, 1)
  const start = bag.eggAt(0).getWorldPosition(new Vector3())
  sales.send(1, queue, shoppers, before, state(3), bag.eggAt)
  counts[2] = 3
  bag.draw(cargoLayout(counts), counts, links, 1)
  sales.update(1)
  assert.deepEqual(root.children[0].position, start)
  assert.equal(root.children.filter((o) => o.position.y > 0).length, 1)
  assert.equal(eggLabel(queue, 1), 4)
  assert.equal(queue.sales, 3)
  assert.equal(buyer.received, 0)
  const first = 1 + throwDuration
  shoppers[buyer.id].base.position.x += 0.15
  sales.update(first - 0.001)
  const target = shoppers[buyer.id].slots[0].getWorldPosition(new Vector3())
  assert.ok(root.children[0].position.distanceTo(target) < 0.03)
  for (let n = 1; n <= 4; n++) {
    const t = first + 0.12 * (n - 1) + 0.01
    sales.update(t)
    assert.equal(buyer.received, n)
    assert.equal(eggLabel(queue, t), 4 - n || '✓')
    assert.equal(queue.bubble(t), buyer)
  }
  assert.ok(root.children.every((o) => o.position.y < 0))
  assert.equal(sales.busy, false)
  sales.update(4)
  assert.equal(buyer.received, 4)
  assert.equal(queue.front().received, 0)
  assert.equal(eggLabel(queue, 4), 2)
})

test('the beaver can fill a partial basket and the player can finish it without a second payout', () => {
  const before = state(1, 1)
  const { root, sales, queue, buyer, shoppers, worker } = setup(before)
  assert.equal(buyer.received, 1)
  sales.send(1, queue, shoppers, before, state(1, 2))
  sales.update(1)
  assert.deepEqual(root.children[0].position, worker.position)
  sales.update(1.6)
  assert.equal(buyer.received, 2)
  assert.equal(queue.front(), buyer)
  assert.equal(queue.sales, 1)
  sales.send(2, queue, shoppers, state(1, 2), state(2), () => new Group())
  sales.update(3)
  assert.equal(buyer.received, 3)
  assert.equal(queue.sales, 2)
  assert.equal(queue.front().received, 0)
})
