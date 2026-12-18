import { detour } from './src/depot-workers.js'
import { chapterSize, decodeFarm } from './src/chain.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localFarm } from './src/local-farm.js'
import { assistant, stepAssistant } from './src/assistant.js'
import { mixedAt, mixedNests, eggBin, dairy } from './src/mixed-pen.js'
import { buildSites, station, plots } from './src/work-sites.js'
import { helperSlot, henSlot, cowSlot, isHire, costs, shiftSeconds } from './src/economy.js'
import { sale } from './src/rules.js'
import { upgrades } from './src/chapter.js'

function start(zone, stock = {}) {
  let value = null
  const db = {
    getItem: () => value,
    setItem: (_, v) => {
      value = v
    },
  }
  localFarm(db)
  const p = JSON.parse(value)
  p.active = zone
  p.frontier = 9
  p.fields[0].inventory = 0
  p.fields[zone].coins = 20000
  Object.assign(p.fields[zone].stock, stock)
  p.fields[zone].depot.stock.fill(20)
  value = JSON.stringify(p)
  let s = localFarm(db).state
  return {
    get state() {
      return s
    },
    run(op, point, t, arg = 0) {
      s = localFarm(db).update(s.rev, 10, { op, arg, ...point, at: t * 1000 })
    },
    buy(j, t) {
      this.run(8, buildSites[zone][j], t, j)
    },
    depot(action) {
      s = localFarm(db).update(s.rev, 16, action)
    },
    help(action) {
      s = localFarm(db).update(s.rev, 11, action)
    },
    travel(i) {
      s = localFarm(db).update(s.rev, 7, i)
    },
  }
}

test('every production farm has a timed hire, distinct from animal upgrades', () => {
  for (let i = 2; i < 10; i++) {
    assert.ok(upgrades[i].some((_, j) => isHire(i, j)))
    for (const [j, p] of buildSites[i].entries())
      for (const q of buildSites[i].slice(j + 1))
        assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1.24, 'overlapping pads in zone ' + i)
  }
})
for (const i of [5, 6, 8, 9])
  test('no duplicated pens or processing at ' + i, () => {
    const game = start(i, { 0: 8, 1: 3 })
    for (const op of [1, 2, 12, 13, ...(i === 5 ? [] : [3])])
      assert.throws(() => game.run(op, station(i, op) || sale, 10))
  })
for (const i of [5])
  test('dairy ' + i + ' preserves pending output, upgrades cows and milking independently', () => {
    const game = start(i, { 0: 6, 1: 2 }),
      j = cowSlot[i]
    assert.deepEqual(dairy(game.state, i), { amount: 3, seconds: 7, second: false })
    game.run(3, station(i, 3), 1)
    for (let k = 0; k < 3; k++) game.buy(j + k, 2 + k)
    assert.deepEqual(dairy(game.state, i), { amount: 7, seconds: 6, second: true })
    game.run(3, station(i, 3), 8)
    assert.equal(game.state.stock[5], 3)
    game.run(3, station(i, 3), 9)
    assert.throws(() => game.run(3, station(i, 3), 14))
    game.run(3, station(i, 3), 15)
    assert.equal(game.state.stock[5], 10)
  })

for (const i of [4, 5, 6, 7, 9])
  test('helper ' + i + ' completes orders while away without taking player stock, stops at deadline', (t) => {
    let at = 1900000000000
    t.mock.method(Date, 'now', () => at)
    const game = start(i, { 0: 3, 2: 2, 4: 2, 5: 4, 6: 1 })
    const j = helperSlot[i]
    const hand = assistant()
    game.buy(j, at / 1000)
    const balance = game.state.coins
    assert.equal(balance, 20000 - costs[i][j][0])
    assert.throws(() => game.buy(j, at / 1000))
    game.travel(0)
    const stock = [...game.state.fields[i].stock]
    let last
    const target = i === 6 || i === 9 ? 4 : 2
    for (let n = 0; n < 5500 && game.state.fields[i].sales < target; n++) {
      at += 100
      if (detour(hand, i, game.state.fields, 0.1, null, (h, zone, op) => game.depot({ ...h, zone, op, at })))
        continue
      const action = stepAssistant(hand, game.state.fields[i], i, 0.1, at)
      if (!action) continue
      game.help(action)
      last = action
      assert.throws(() => game.help(action))
    }
    assert.equal(game.state.fields[i].sales, target, JSON.stringify(game.state.fields[i]))
    assert.deepEqual(game.state.fields[i].stock, stock)
    assert.ok(game.state.coins > balance)
    at = 1900000000000 + shiftSeconds * 1000
    assert.throws(() => game.help({ ...last, at }), /Invalid assistant/)
    game.travel(i)
    game.buy(j, at / 1000)
    assert.equal(game.state.until[j], at / 1000 + shiftSeconds)
  })

test('Devnet profile keeps each upgraded barn, nest and worker basket independent', () => {
  const b = Buffer.alloc(chapterSize)
  b[0] = 3
  b.write('FD1', 273)
  b.write('FD1', 472)
  for (const [zone, p] of [
    [5, 456],
    [6, 460],
    [8, 464],
    [9, 468],
  ]) {
    b[p] = zone
    b.writeUInt16LE(500 + zone, p + 1)
    b[p + 3] = 0x12
  }
  for (const [zone, p] of [
    [4, 229],
    [5, 243],
    [6, 257],
    [7, 428],
    [9, 442],
  ]) {
    b.writeUInt32LE(2000 + zone, p)
    b.writeUInt32LE(1500 + zone, p + 4)
    b[p + 8] = zone
    b[p + 13] = 0xa1
  }
  const { fields } = decodeFarm(b, '1'.repeat(32))
  for (const i of [5, 6, 8, 9]) {
    assert.equal(fields[i].feed, i === 9 ? i : 0)
    assert.equal(fields[i].stored, i === 9 ? 500 + i : 0)
    if (i === 6 || i === 8) assert.deepEqual(fields[i].upgrades.slice(6, 8), [2, 1])
  }
  for (const i of [4, 5, 6, 7, 9]) {
    assert.equal(fields[i].until[helperSlot[i]], 2000 + i)
    assert.equal(fields[i].assistant.at, 1500 + i)
    assert.equal(fields[i].assistant.stock[0], i)
    assert.deepEqual(fields[i].assistant.stock.slice(-2), [1, 10])
  }
})
