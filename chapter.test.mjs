import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chapterSize, decodeFarm, readStage } from './src/chain.js'
import { jobsFor, orderFor, stageProgress, crewReady, stops } from './src/chapter.js'
import { market } from './src/market.js'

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
    [12, 48, 7, 0, 0, 0, 0, 0, 0, 1280],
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
  assert.equal(decodeFarm(b.subarray(0, 486), wallet).coins, 48)
  b[0] = 1
  assert.equal(decodeFarm(b.subarray(0, 276), wallet).coins, 12)
})

test('every rotating order has a reachable first task and a valid destination', () => {
  for (let i = 2; i <= 9; i++) {
    for (let sales = 0; sales < 12; sales++) {
      const s = { ...empty(), sales, stalls: [sales, sales, sales, sales] }
      for (let k = 0; k < (i === 9 ? 4 : 1); k++) {
        const { list, next } = jobsFor(i, s, 10, k)
        assert.ok(!next.disabled && !next.inputs.length)
        for (const job of list) assert.ok(stops[job.loc])
        assert.equal(list.at(-1).loc, 4 + k)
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

test('crew respects the manual oven, shift cooldown, stock and enabled roles', () => {
  const s = empty()
  assert.equal(crewReady(s, 10), false)
  s.flags = 1
  s.ready[4] = 11
  assert.equal(crewReady(s, 10), false)
  assert.equal(crewReady(s, 11), true)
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
  for (let i = 2; i <= 9; i++) {
    const s = { ...empty(), mask: 6 }
    assert.equal(stageProgress(i, s).complete, false)
    assert.equal(stageProgress(i, s).stars, 2)
    if (i === 7) assert.equal(stageProgress(i, s).goals[2].value, 3)
    s.mask = 7
    assert.equal(stageProgress(i, s).complete, true)
  }
})
