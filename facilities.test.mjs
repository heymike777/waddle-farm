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
  p.active = p.frontier = zone
  p.fields[0].inventory = 0
  p.fields[zone].coins = 20000
  Object.assign(p.fields[zone].stock, stock)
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
for (const i of [5, 6, 8])
  test('mixed coop ' + i + ' starts at two hens, upgrades nests and pauses at capacity', () => {
    const game = start(i, { 0: 10 }),
      j = henSlot[i]
    const pen = (t) => mixedAt(game.state, i, t)
    assert.equal(pen(10).hens, 2)
    assert.equal(pen(10).nests, 3)
    assert.equal(pen(10).basket, false)
    game.run(1, station(i, 1), 10)
    assert.equal(pen(15).eggs, 0)
    assert.equal(pen(16).eggs, 3)
    assert.equal(pen(50).eggs, 7)
    assert.equal(pen(50).feed, 7)
    assert.throws(() => game.run(12, station(i, 1), 50))
    game.run(12, mixedNests[0], 50)
    assert.equal(game.state.stock[2], 1)
    assert.throws(() => game.run(12, mixedNests[0], 50))
    game.buy(j, 51)
    game.buy(j + 1, 52)
    game.buy(j + 2, 53)
    assert.equal(pen(53).hens, 3)
    assert.equal(pen(53).delay, 5)
    assert.equal(pen(53).nests, 6)
    assert.equal(pen(100).eggs, 63)
    game.buy(j + 2, 100)
    assert.equal(pen(100).basket, true)
    assert.equal(pen(105).stored, 3)
    game.run(13, eggBin, 106)
    assert.equal(game.state.stock[2], 4)
    assert.equal(pen(106).feed, 0)
  })

for (const i of [5, 6, 9])
  test('dairy ' + i + ' preserves pending output, upgrades cows and milking independently', () => {
    const game = start(i, { 0: 6 }),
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

for (const i of [6, 8, 9])
  test('walk wheat to flour to bread in zone ' + i, () => {
    const g = start(i)
    for (const k of [0, 8, 16, 4, 12]) if (g.state.stock[0] < 6) g.run(0, plots[k], 1)
    assert.ok(g.state.stock[0] >= 6)
    g.run(2, station(i, 2), 2)
    assert.throws(() => g.run(2, station(i, 2), 6))
    g.run(2, station(i, 2), 7)
    assert.equal(g.state.stock[4], 2)
    g.run(4, station(i, 4), 9)
    assert.throws(() => g.run(4, station(i, 4), 13))
    g.run(4, station(i, 4), 14)
    assert.equal(g.state.stock[6], 1)
    if (i !== 9) {
      g.run(7, sale, 20)
      assert.equal(g.state.sales, 1)
    }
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
    assert.equal(fields[i].feed, i)
    assert.equal(fields[i].stored, 500 + i)
    if (i === 6 || i === 8) assert.deepEqual(fields[i].upgrades.slice(6, 8), [2, 1])
  }
  for (const i of [4, 5, 6, 7, 9]) {
    assert.equal(fields[i].until[helperSlot[i]], 2000 + i)
    assert.equal(fields[i].assistant.at, 1500 + i)
    assert.equal(fields[i].assistant.stock[0], i)
    assert.deepEqual(fields[i].assistant.stock.slice(-2), [1, 10])
  }
})
