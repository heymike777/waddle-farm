import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readStage, stageSize } from './src/chain.js'
import { atJob, jobPoint, upgrades, worldJobs } from './src/chapter.js'
import { applyCut, buildSites, gather, plots, station } from './src/work-sites.js'
import { penObstacles, penRoute, resolveFences } from './src/pen-fences.js'
import { localFarm } from './src/local-farm.js'
import {
  pastureRows,
  penAt,
  penVisit,
  penPlots,
  feeder,
  contact,
  basket,
  basketBody,
  nests,
} from './src/coop.js'
import { improvement } from './src/improvements.js'
import { penHand, stepPenHand } from './src/pen-hands.js'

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

test('each priced level has an effect to preview and confirm', () => {
  for (let i = 2; i <= 9; i++) {
    const s = readStage(new Uint8Array(stageSize), 0, i)
    upgrades[i].forEach(([, limit], j) => {
      for (let n = 0; n < limit; n++) {
        const [title, detail] = improvement(i, j, s)
        assert.ok(title && detail)
        assert.doesNotMatch(title + detail, /undefined|NaN|Upgrade complete/)
        s.upgrades[j]++
      }
    })
  }
})

test('expansion rows unlock in pairs and the keeper can cut them when the old field is empty', () => {
  const s = readStage(new Uint8Array(stageSize), 0, 3)
  const [first, second] = pastureRows
  const cut = (p, t) => penVisit(s, { ...p, op: 0, arg: 0, at: t * 1000 }, 3)
  assert.equal(contact(s, first[0], 10, 3), undefined)
  s.upgrades[1] = 1
  assert.equal(penPlots(s, 3).length, 22)
  assert.equal(penPlots(s, 2).length, 20)
  assert.equal(contact(s, second[0], 11, 3), undefined)
  cut(first[0], 12)
  s.upgrades[1] = 2
  cut(second[1], 14)
  cut(penPlots(s, 3)[0], 20)
  assert.ok(s.stalls[3] > 0)
  assert.equal(contact(s, first[0], 31, 3), undefined)
  assert.equal(contact(s, first[0], 32, 3).op, 0)
  assert.equal(contact(s, second[1], 33, 3), undefined)
  assert.equal(contact(s, second[1], 34, 3).op, 0)
  s.extra = (1 << 20) - 1
  s.ready[0] = 65
  s.ready.fill(0, 2)
  s.stalls.fill(0, 2)
  s.upgrades[3] = 1
  const h = penHand(0)
  let job
  for (let n = 0; n < 300 && !job; n++) job = stepPenHand(h, s, 3, 1 / 60, 45000 + n * 16)
  assert.equal(job.op, 14)
  assert.equal(contact(s, job, 50, 3).op, 0)
})

test('new sheep increase wool per bundle, pasture and shears reduce the cycle independently', () => {
  const s = readStage(new Uint8Array(stageSize), 0, 3)
  assert.equal(penAt(s, 1, 3).delay, 8)
  s.upgrades[0] = 2
  s.upgrades[1] = 2
  assert.equal(penAt(s, 1, 3).delay, 6)
  s.upgrades[2] = 2
  s.stock[0] = 2
  penVisit(s, { ...feeder, op: 1, arg: 0, at: 1000 }, 3)
  assert.equal(penAt(s, 4, 3).stored, 0)
  assert.equal(penAt(s, 5, 3).stored, 5)
  assert.equal(penAt(s, 9, 3).stored, 10)
})

test('Windmill Fields accepts 37 wheat alongside an old batch and runs unattended across saves', () => {
  let value = null
  const store = {
    getItem: () => value,
    setItem: (_, v) => {
      value = v
    },
  }
  localFarm(store)
  const profile = JSON.parse(value)
  profile.active = profile.frontier = 4
  const field = profile.fields[4]
  field.stock[0] = 37
  field.upgrades[0] = 1
  field.jobs[1] = 0x42
  field.ready[2] = 95
  value = JSON.stringify(profile)
  const visit = (rev, at, point = station(4, 2)) =>
    localFarm(store).update(rev, 10, { op: 2, arg: 0, at: at * 1000, ...point })
  assert.throws(() => visit(0, 100, { x: 0, z: 0 }), /Out of reach/)
  const loaded = visit(0, 100, buildSites[4][0])
  assert.deepEqual([loaded.stock[0], loaded.stock[4], loaded.extra], [1, 2, 6])
  const status = (t) => worldJobs(4, loaded, t).find((j) => j.mill).mill
  assert.equal(status(104).ready, 0)
  assert.equal(status(105).ready, 2)
  assert.equal(status(129).ready, 10)
  assert.equal(status(130).ready, 12)
  const collected = visit(1, 130)
  assert.equal(collected.stock[4], 10)
  assert.equal(collected.jobs[2], 4)
  assert.equal(collected.extra, 30)
  assert.throws(() => visit(2, 131), /Task unavailable/)
})

function visitZone(i, coins, grain = 0) {
  let value = null
  const store = {
    getItem: () => value,
    setItem: (_, v) => {
      value = v
    },
  }
  localFarm(store)
  const profile = JSON.parse(value)
  profile.active = profile.frontier = i
  const field = profile.fields[i]
  field.coins = coins
  field.stock[0] = grain
  value = JSON.stringify(profile)
  return (t, op, point, arg = 0) => {
    const farm = localFarm(store)
    return farm.update(farm.state.rev, 10, { op, arg, ...point, at: t * 1000 })
  }
}

test('pen storage is bought in two steps, with no lost feed or instant catch-up when space opens', () => {
  for (const zone of [2, 3]) {
    const coop = zone === 2
    const visit = visitZone(zone, 320, 60)
    const slot = zone + 2
    const buy = (t) => visit(t, 8, buildSites[zone][slot], slot)
    const initial = visit(10, 1, feeder)
    assert.equal(penObstacles(zone, initial).includes(basketBody), !coop)
    const full = penAt(initial, 900, zone)
    assert.deepEqual([full.eggs, full.stored, full.feed, full.next], coop ? [7, 0, 57, 0] : [0, 15, 55, 0])
    const expanded = buy(900)
    assert.equal(expanded.coins, 240)
    assert.equal(expanded.ready[1], coop ? 906 : 908)
    assert.equal(penObstacles(zone, expanded).includes(basketBody), !coop)
    assert.throws(() => visit(1000, 8, basket, slot), /Out of reach/)
    const final = buy(1800)
    assert.equal(final.coins, 0)
    assert.equal(final.upgrades[slot], 2)
    assert.equal(penObstacles(zone, final).includes(basketBody), true)
    assert.deepEqual([final.site, final.stalls[1], final.stalls[0]], coop ? [63, 0, 54] : [0, 48, 44])
    const picked = visit(2700, 13, basket)
    assert.equal(picked.stock[zone], 10)
    assert.equal(picked.stalls[1], coop ? 44 : 170)
    assert.equal(picked.stalls[0], 0)
    assert.throws(() => buy(2800), /Upgrade unavailable/)
    const short = visitZone(zone, 319)
    short(10, 8, buildSites[zone][slot], slot)
    assert.throws(() => short(15, 8, buildSites[zone][slot], slot), /Upgrade unavailable/)
  }
})

test('old overflow stays collectible and clearing a full starter pen restarts its timer', () => {
  for (const zone of [2, 3]) {
    const s = readStage(new Uint8Array(stageSize), 0, zone)
    s.stalls[1] = 87
    s.stalls[0] = 10
    if (zone === 2) s.site = 63
    assert.ok(penObstacles(zone, s).includes(basketBody))
    penVisit(s, { ...basket, at: 1e6, op: 13, arg: 0 }, zone)
    assert.equal(s.stock[zone], 10)
    assert.equal(s.stalls[1], 77)
    for (let left = 77; left > 0; left -= 10) {
      s.stock[zone] = 0
      penVisit(s, { ...basket, at: 1e6, op: 13, arg: 0 }, zone)
      assert.equal(s.stock[zone], Math.min(left, 10))
    }
    if (zone === 2) {
      assert.ok(!penObstacles(zone, s).includes(basketBody))
      penVisit(s, { ...nests[5], at: 2e6, op: 12, arg: 5 })
      assert.equal(s.ready[1], 0)
      penVisit(s, { ...nests[0], at: 3e6, op: 12, arg: 0 })
      assert.equal(s.ready[1], 3006)
    } else assert.equal(s.ready[1], 1008)
    assert.equal(s.stalls[0], 10)
  }
})

test('purchased cow affects the next batch, and both wheat upgrades double actual harvests', () => {
  const milk = visitZone(5, 950, 4)
  const cow = station(5, 3)
  milk(10, 3, cow)
  assert.equal(milk(11, 8, buildSites[5][2], 2).coins, 0)
  assert.equal(milk(17, 3, cow).stock[5], 3)
  milk(18, 3, cow)
  assert.equal(milk(25, 3, cow).stock[5], 9)
  for (const zone of [4, 6]) {
    const wheat = visitZone(zone, zone === 4 ? 720 : 1100)
    assert.equal(wheat(10, 8, buildSites[zone][1], 1).coins, 0)
    assert.equal(wheat(20, 0, plots[0]).stock[0], 6)
    assert.throws(() => wheat(21, 0, plots[0]), /No ripe crop/)
  }
})
