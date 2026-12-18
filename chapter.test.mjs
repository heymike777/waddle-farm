import { plotAt } from './src/rules.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chapterSize, decodeFarm, readStage } from './src/chain.js'
import { jobsFor, orderFor, stageProgress, crewReady, jobPoint, deliveredCarrots } from './src/chapter.js'
import { penAt, penVisit, basket, feeder, nests, eggsDue, contact } from './src/coop.js'
import { market, throwDuration, customerSpot } from './src/market.js'

const empty = () => readStage(new Uint8Array(88))
const wallet = '1'.repeat(32)

test('profile upgrades keep the first two farms and decode little-endian production records', () => {
  const b = Buffer.alloc(chapterSize + 1).subarray(1)
  b[0] = 3
  b[475] = 9
  b[77] = 12
  b[276] = 48
  b.writeBigUInt64LE(1234n, 478)
  b[486] = 7
  const last = b.subarray(-88)
  last.writeUInt32LE(1280)
  last[20 + 6] = 10
  last.writeUInt32LE(123456, 38 + 4 * 4)
  last[61] = 179
  last.writeUInt16LE(307, 71)
  last.writeInt16LE(-2100, 73)
  last.writeBigInt64LE(423456789123n, 77)
  last[86] = 5
  const s = decodeFarm(b, wallet)
  assert.deepEqual(
    s.fields.map((f) => f.coins),
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 1347],
  )
  assert.equal(s.xp, 1234)
  assert.equal(s.stock[6], 10)
  assert.equal(s.ready[4], 123456)
  assert.equal(s.jobs[3], 179)
  assert.equal(s.stalls[3], 307)
  assert.equal(s.position.x, -2.1)
  assert.equal(s.position.at, 423456789123)
  assert.equal(s.stars[9], 5)
  assert.throws(() => decodeFarm(b.subarray(0, 486), wallet))
  b[475] = 10
  assert.throws(() => decodeFarm(b, wallet))
  b[475] = 1
  b[0] = 2
  assert.equal(decodeFarm(b.subarray(0, 486), wallet).coins, 60)
  b[0] = 1
  assert.equal(decodeFarm(b.subarray(0, 276), wallet).coins, 12)
})

test('every rotating order has a reachable first task and a valid destination', () => {
  for (let i = 4; i <= 9; i++) {
    for (let sales = 0; sales < 12; sales++) {
      const s = { ...empty(), sales, stalls: [sales, sales, sales, sales] }
      for (let k = 0; k < (i === 9 ? 4 : 1); k++) {
        const { list, next } = jobsFor(i, s, 10, k)
        assert.ok(!next.disabled && !next.inputs.length)
        for (const job of list) assert.ok(jobPoint(i, s, job, 10))
        assert.equal(list.at(-1).arg, k)
        assert.equal(list.at(-1).disabled, true)
      }
    }
  }
})

test('partial dairy orders only request the remaining products', () => {
  const s = empty()
  s.stock[5] = 2
  const shipment = jobsFor(5, s, 1).list.at(-1)
  assert.equal(shipment.verb, 'Deliver part')
  assert.equal(shipment.disabled, false)
  s.delivered = [2, 1, 0]
  assert.deepEqual(orderFor(5, s), [
    [2, 1],
    [1, 3],
  ])
  s.stock[2] = 1
  s.stock[1] = 3
  assert.equal(jobsFor(5, s, 1).next.verb, 'Deliver order')
})

test('bakery finishes queued goods before switching recipes and previews the correct timer', () => {
  const s = empty()
  s.sales = 3
  s.jobs[3] = 0x61
  s.ready[4] = 20
  assert.equal(jobsFor(6, s, 14).next.wait, 6)
  assert.equal(jobsFor(6, s, 20).next.verb, 'Collect bread')
  s.jobs[3] = 0
  s.stock[4] = 3
  s.stock[5] = 2
  s.stock[2] = 2
  assert.equal(jobsFor(6, s, 20).next.arg, 3)
})

test('festival queues have independent specials, no partial sales and one shared oven or hive slot', () => {
  const s = empty()
  s.stalls[2] = 9
  s.stock[6] = 2
  assert.deepEqual(orderFor(9, s, 2), [[6, 4]])
  assert.deepEqual(orderFor(9, s, 1), [[5, 2]])
  assert.ok(jobsFor(9, s, 12, 2).list.at(-1).disabled)
  s.jobs[3] = 0xb3
  assert.equal(jobsFor(9, s, 12, 2).next.op, 5)
  s.jobs[3] = 0x61
  assert.equal(jobsFor(9, s, 12, 3).next.op, 4)
  const line = market(6)
  line.advance(1)
  line.advance(1.2)
  assert.equal(line.front().id, 2)
})

test('ordinary and starred vegetable sales land in the original basket before the line moves', () => {
  for (const [sales, count] of [
    [0, 2],
    [9, 4],
  ]) {
    const s = empty()
    s.sales = sales + 6
    s.stalls = [sales, 3, 2, 1]
    const line = market(6, s.sales)
    const buyer = line.front()
    assert.equal(deliveredCarrots(9, s, s), 0)
    assert.equal(deliveredCarrots(9, s, { ...s, sales: s.sales + 1, stalls: [sales, 4, 2, 1] }), 0)
    const after = { ...s, sales: s.sales + 1, stalls: [sales + 1, 3, 2, 1] }
    const batch = line.confirmedBatch(3, deliveredCarrots(9, s, after), true)
    assert.equal(batch.length, count)
    for (const [i, flight] of batch.entries()) {
      assert.equal(flight.customer, buyer)
      if (i) assert.ok(flight.start > batch[i - 1].start)
      const impact = flight.start + throwDuration
      assert.equal(line.bubble(impact), buyer)
      assert.equal(line.pose(buyer, impact).z, customerSpot.z)
      flight.customer.received++
    }
    assert.equal(line.sales, after.sales)
    assert.equal(line.pose(buyer, 4.5).received, count)
    assert.ok(line.pose(buyer, 4.5).z > customerSpot.z)
    assert.equal(line.bubble(4.5), line.front())
    assert.equal(line.front().received, 0)
  }
})

test('Milk Creek keeps partial carrots and throws only the remainder when the mixed order closes', () => {
  const s = empty()
  const partial = { ...s, delivered: [0, 0, 2] }
  const line = market(6)
  const buyer = line.front()
  const batch = line.confirmedBatch(0, deliveredCarrots(5, s, partial), false)
  assert.equal(batch.length, 2)
  for (const f of batch) f.customer.received++
  assert.equal(line.front(), buyer)
  assert.equal(line.pose(buyer, 10).received, 2)
  const done = { ...s, sales: 1 }
  assert.equal(deliveredCarrots(5, partial, done), 1)
  assert.equal(deliveredCarrots(5, { ...s, delivered: [0, 0, 3] }, done), 0)
})

test('crew respects the manual oven, shift cooldown, stock and enabled roles', () => {
  const s = empty()
  assert.equal(crewReady(s, 10), false)
  s.flags = 1
  s.ready[4] = 11
  assert.equal(crewReady(s, 10), false)
  assert.equal(crewReady(s, 11), true)
  s.ready[0] = 36
  assert.equal(crewReady(s, 35), false)
  assert.equal(crewReady(s, 36), true)
  s.ready[0] = 0
  s.jobs[3] = 0x61
  assert.equal(crewReady(s, 11), false)
  s.jobs[3] = 0
  s.stock[4] = 2
  assert.equal(crewReady(s, 11), false)
  assert.equal(jobsFor(8, s, 11).next.verb, 'Bake bread')
  s.stock[4] = 0
  s.stock[0] = 247
  assert.equal(crewReady(s, 11), false)
  s.flags = 16
  s.stock[6] = 1
  assert.equal(crewReady(s, 11), true)
})

test('bonus stars alone never unlock another farm and moving hives retains the blossom star', () => {
  for (let i = 3; i <= 9; i++) {
    const s = { ...empty(), mask: 6 }
    assert.equal(stageProgress(i, s).complete, false)
    assert.equal(stageProgress(i, s).stars, 2)
    if (i === 7) assert.equal(stageProgress(i, s).goals[2].value, 3)
    s.mask = 7
    assert.equal(stageProgress(i, s).complete, true)
  }
})

test('walk through wheat, deposit it at the trough, pick up a single egg at its own nest', () => {
  const s = empty()
  const field = { x: -2.1, z: -5.3 }
  const visit = (op, point, t, arg = 0) => penVisit(s, { ...point, at: t * 1000, op, arg })
  visit(0, field, 10)
  const wheat = s.stock[0]
  assert.ok(wheat >= 2)
  assert.equal(contact(s, field, 11), undefined)
  assert.throws(() => visit(1, field, 11))
  visit(1, feeder, 12)
  assert.equal(s.stock[0], 0)
  assert.equal(s.stalls[0], wheat)
  assert.equal(penAt(s, 17).eggs, 0)
  assert.equal(penAt(s, 18).eggs, 3)
  assert.throws(() => visit(12, nests[1], 18))
  visit(12, nests[0], 18)
  assert.equal(s.stock[2], 1)
  assert.equal(s.site, 2)
  assert.throws(() => visit(12, nests[0], 19))
  assert.equal(s.stalls[0], wheat - 2)
  assert.equal(contact(s, field, 34), undefined)
  assert.equal(contact(s, field, 35).op, 0)
})
test('a full trough keeps producing into the basket while away, including a partial final cycle', () => {
  const s = empty()
  s.upgrades[4] = 2
  s.stock[0] = 65
  penVisit(s, { ...feeder, at: 10000, op: 1, arg: 0 })
  assert.equal(s.stock[0], 5)
  assert.equal(penAt(s, 28).eggs, 63)
  assert.equal(penAt(s, 28).stored, 0)
  assert.equal(penAt(s, 34).stored, 2)
  assert.equal(penAt(s, 34).feed, 52)
  assert.throws(() => penVisit(s, { ...feeder, at: 34000, op: 13, arg: 0 }))
  penVisit(s, { ...nests[5], at: 35000, op: 12, arg: 5 })
  assert.equal(penAt(s, 40).stored, 3)
  const full = penAt(s, 9999)
  assert.deepEqual([full.eggs, full.stored, full.feed, full.next], [63, 53, 0, 0])
  penVisit(s, { ...basket, at: 9999000, op: 13, arg: 0 })
  assert.equal(s.stock[2], 10)
  assert.equal(s.stalls[1], 44)
  assert.throws(() => penVisit(s, { ...basket, at: 10000000, op: 13, arg: 0 }))
})
test('old paused pens catch up, reserve room for feed and keep excess eggs or grain', () => {
  const s = empty()
  s.upgrades[4] = 2
  s.site = 63
  s.position.at = 10000
  s.stalls[0] = 12
  assert.equal(penAt(s, 46).stored, 12)
  s.stalls[1] = 585
  s.stock[0] = 15
  penVisit(s, { ...feeder, at: 46000, op: 1, arg: 0 })
  assert.equal(s.stock[0], 12)
  assert.equal(contact(s, feeder, 100), undefined)
  assert.equal(penAt(s, 100).stored, 600)
  s.stock[2] = 250
  assert.equal(contact(s, basket, 100), undefined)
  assert.equal(s.stock[2], 250)
  s.stock[2] = 5
  penVisit(s, { ...basket, at: 100000, op: 13, arg: 0 })
  assert.equal(s.stock[2], 10)
  assert.equal(s.stalls[1], 595)
  assert.equal(contact(s, basket, 101), undefined)
})
test('coop upgrades change batch rate, a single grain never yields extra eggs', () => {
  const s = empty()
  s.upgrades[0] = 3
  s.upgrades[1] = 2
  s.stock[0] = 1
  penVisit(s, { ...feeder, at: 10000, op: 1, arg: 0 })
  assert.equal(penAt(s, 13).eggs, 0)
  assert.equal(penAt(s, 14).eggs, 1)
  assert.equal(penAt(s, 99).eggs, 1)
})
test('existing egg jobs finish once, old carrot orders become feed, all new orders ask for eggs', () => {
  const s = empty()
  s.sales = 2
  s.delivered[0] = 2
  s.jobs[0] = 34
  s.ready[1] = 15
  assert.equal(eggsDue(s), 4)
  assert.equal(penAt(s, 14).eggs, 0)
  penVisit(s, { ...nests[0], at: 15000, op: 12, arg: 0 })
  assert.equal(s.jobs[0], 0)
  assert.equal(s.stock[2], 1)
  assert.equal(s.site, 2)
  assert.equal(s.stalls[0], 2)
  assert.equal(s.delivered[0], 0)
  assert.deepEqual(orderFor(2, s), [[2, 4]])
  assert.equal(penAt(s, 21).eggs, 7)
})

test('walking cuts only the touched grass, leaving stubble until regrowth', () => {
  const s = empty()
  const mow = (p, t) => penVisit(s, { ...p, op: 0, arg: 0, at: t * 1000 }, 3)
  assert.equal(contact(s, feeder, 1, 3), undefined)
  mow(plotAt(0), 10)
  assert.deepEqual([s.stock[0], s.extra], [1, 1])
  assert.throws(() => mow(plotAt(0), 11))
  mow(plotAt(1), 11)
  assert.deepEqual([s.stock[0], s.extra], [2, 3])
  assert.equal(penAt(s, 29, 3).cut, 3)
  assert.equal(penAt(s, 30, 3).cut, 2)
  mow(plotAt(0), 30)
  assert.equal(penAt(s, 31, 3).cut, 1)
  assert.equal(s.stock[0], 3)
})
test('sheep graze through stored grass and old paid jobs finish exactly once', () => {
  const s = empty()
  s.upgrades[5] = 2
  s.stock[0] = 62
  s.jobs[0] = 0x34
  s.ready[1] = 12
  s.sales = 2
  s.delivered[0] = 2
  s.upgrades[0] = 5
  s.upgrades[1] = 2
  s.upgrades[2] = 2
  penVisit(s, { ...feeder, op: 1, arg: 0, at: 10000 }, 3)
  assert.deepEqual([s.stalls[0], s.stock[0], s.delivered[0]], [60, 2, 2])
  assert.equal(contact(s, basket, 11, 3), undefined)
  assert.equal(penAt(s, 12, 3).stored, 4)
  assert.equal(penAt(s, 16, 3).stored, 12)
  assert.equal(penAt(s, 999, 3).stored, 484)
  penVisit(s, { ...basket, op: 13, arg: 0, at: 999000 }, 3)
  assert.deepEqual([s.stock[3], s.stalls[1], s.stalls[0], s.jobs[0]], [10, 474, 0, 0])
  assert.equal(contact(s, basket, 1000, 3), undefined)
})

test('all twenty pen timers survive staggered cuts, a trough visit and a save', () => {
  const s = empty()
  s.bag = 2
  for (let j = 19; j >= 0; j--) penVisit(s, { ...plotAt(j), op: 0, arg: 0, at: (29 - j) * 1000 }, 3)
  penVisit(s, { ...feeder, op: 1, arg: 0, at: 29500 }, 3)
  const restored = structuredClone(s)
  assert.equal(restored.stalls[0], 20)
  for (let j = 0; j <= 20; j++) assert.equal(penAt(restored, 29 + j, 3).cut, (1 << (20 - j)) - 1)
})

test('old shared pen deadlines survive a new cut without extending them', () => {
  const s = empty()
  s.flags = 1
  s.ready[0] = 15
  s.extra = 1
  penVisit(s, { ...plotAt(19), op: 0, arg: 0, at: 14001 }, 3)
  assert.equal(penAt(s, 15, 3).cut, 1 << 19)
  assert.equal(penAt(s, 34, 3).cut, 1 << 19)
  assert.equal(penAt(s, 35, 3).cut, 0)
})

test('the two pen worker clocks are never displayed as products or used in production zones', () => {
  const bytes = Buffer.alloc(88)
  bytes.writeUInt32LE(1803456123, 24)
  bytes.writeUInt32LE(1803456100, 28)
  const pen = readStage(bytes, 0, 2)
  assert.deepEqual(pen.handTimes, [1803456123, 1803456100])
  assert.ok(pen.stock.every((n) => n === 0))
  assert.ok(readStage(bytes, 0, 4).stock.some((n) => n > 0))
})
