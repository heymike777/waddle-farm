import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readStage, stageSize } from './src/chain.js'
import { atJob, jobPoint, upgrades, worldJobs } from './src/chapter.js'
import { applyCut, buildSites, gather, plots, station } from './src/work-sites.js'
import { penObstacles, penRoute, resolveFences } from './src/pen-fences.js'
import { localFarm } from './src/local-farm.js'

test('every improvement has its own reachable, priced pad and rejects remote payment', () => {
  let value = null
  const store = {
    getItem: () => value,
    setItem: (_, v) => {
      value = v
    },
  }
  localFarm(store)
  const initial = value
  for (let i = 2; i <= 9; i++) {
    assert.equal(buildSites[i].length, upgrades[i].length)
    for (const [arg, p] of buildSites[i].entries()) {
      const profile = JSON.parse(initial)
      profile.active = profile.frontier = i
      const [, limit, cost] = upgrades[i][arg]
      profile.fields[i].coins = cost
      value = JSON.stringify(profile)
      const game = localFarm(store)
      const buy = { op: 8, arg, at: 1e6 }
      assert.throws(() => game.update(0, 10, { ...buy, x: 0, z: 0.81 }), /Out of reach/)
      const route = penRoute({ x: 0, z: 0.81 }, { ...p }, penObstacles(i))
      let end = route
      while (end.next) end = end.next
      assert.equal(end.x, p.x)
      assert.equal(end.z, p.z)
      const pos = { ...p }
      resolveFences(pos, penObstacles(i))
      assert.deepEqual(pos, p)
      const s = game.update(0, 10, { ...buy, ...p })
      assert.equal(s.coins, 0)
      assert.equal(s.upgrades[arg], 1)
      assert.ok(limit >= 1)
      assert.throws(() => game.update(1, 10, { ...buy, ...p }), /Upgrade unavailable/)
    }
  }
})

test('walking through mixed rows picks just the nearby ripe plants, each with its own deadline', () => {
  for (const zone of [4, 5, 6, 7, 8, 9]) {
    const s = readStage(new Uint8Array(stageSize), 0, zone)
    const cut = (j, t) => {
      const p = { ...plots[j], at: t * 1000 }
      const job = gather(zone, s, p)
      assert.ok(job)
      applyCut(zone, s, { ...job, ...p })
      assert.equal(gather(zone, s, p), undefined)
    }
    cut(0, 10)
    const id = zone === 7 ? 10 : 0
    assert.ok(s.stock[id] > 0 && s.stock[id] < 6)
    if (zone === 5 || zone === 9) {
      cut(6, 12)
      assert.ok(s.stock[1] > 0 && s.stock[0] > 3)
    }
    const last = zone === 7 ? 16 : 19
    cut(last, 20)
    const restored = structuredClone(s)
    assert.ok(gather(zone, restored, { ...plots[0], at: 40000 }))
    assert.equal(gather(zone, restored, { ...plots[last], at: 40000 }), undefined)
    assert.equal(gather(zone, restored, { x: 1, z: 0, at: 50000 }), undefined)
  }
})
test('on-chain crop offsets never leak into inventory, independent festival queues or production timers', () => {
  for (const i of [4, 5, 6, 7, 8, 9]) {
    const b = Buffer.alloc(stageSize)
    b.writeUInt32LE(110, 38)
    const offsets =
      i === 9
        ? [42, 43, 44, 45, 22, 23, 27, 28, 29, 30]
        : [65, 66, 67, 68, 69, 70, 71, 72, 23, i === 5 ? 27 : 21]
    for (const [j, offset] of offsets.entries()) b[offset] = 240 + j
    if (i === 9) b.writeUInt16LE(357, 65)
    const s = readStage(b, 0, i)
    assert.deepEqual(
      s.plotEnds,
      plots.map((_, j) => (j % 2 ? 0 : 110 - j)),
    )
    assert.ok(s.stock.every((n) => n === 0))
    assert.equal(s.stalls[0], i === 9 ? 357 : 0)
    assert.equal(s.ready[1], 0)
  }
})
test('machines have distinct contacts, the oven follows the order and shared batches finish at the correct machine', () => {
  for (let i = 4; i < 10; i++) {
    const s = readStage(new Uint8Array(stageSize), 0, i)
    for (let n = 0; n < 4; n++) {
      s.sales = n
      const actions = worldJobs(i, s, 100)
      if (i === 6) assert.equal(actions.find((j) => j.op === 4).arg, n)
      if (i === 9) assert.equal(actions.filter((j) => j.op === 7).length, 4)
      for (const j of actions) {
        const p = jobPoint(i, s, j)
        assert.deepEqual(
          actions.filter((x) => atJob(i, s, x, p)),
          [j],
        )
      }
    }
  }
  const s = readStage(new Uint8Array(stageSize), 0, 9)
  s.jobs[3] = 0xb3
  const honey = worldJobs(9, s, 100).find((j) => j.slot === 4)
  assert.equal(honey.op, 5)
  assert.ok(atJob(9, s, honey, station(9, 5)))
  assert.ok(!atJob(9, s, honey, station(9, 4)))
})
