// Shared by the real Devnet run and the accelerated local regression test.
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { landCost, landPad, rank, route, unlocked } from '../src/estate.js'
import { capacity } from '../src/backpack.js'
import { basket, feeder, nests, penAt, eggsDue, eggOrder } from '../src/coop.js'
import { buildSites, plots, ripe, plotEnd } from '../src/work-sites.js'
import { costs, products } from '../src/economy.js'
import { sale } from '../src/rules.js'

export async function expand(state, update, wait = delay) {
  const { active, frontier, paid, coins } = state()
  const plot = route[frontier + 1]
  assert.equal(rank(active), frontier)
  assert.ok(plot !== undefined && coins >= landCost(plot) - paid)
  while (state().frontier === frontier) {
    const before = state().coins
    await wait(2400)
    await update(12, { ...landPad, plot, at: Date.now() })
    assert.ok(state().coins < before)
  }
  assert.equal(state().coins, coins + paid - landCost(plot))
  assert.equal(state().paid, 0)
  assert.ok(unlocked(state(), plot))
}

export async function coopRun(state, update, sellPotatoes, overflow, wait = delay) {
  async function travel(i) {
    if (state().active !== i) await update(7, i)
    assert.equal(state().active, i)
  }
  async function visit(op, point, arg = 0) {
    await wait(2000)
    await update(10, { op, arg, ...point, at: Date.now() })
  }
  // The land pad belongs to the last unlocked zone, even when the money
  // comes from an earlier garden. Account for partial deposits on resume.
  const { frontier, paid, fields } = state()
  const plotsLeft = route.slice(frontier + 1, rank(2) + 1)
  const upgrades = overflow ? costs[2][4].slice(fields[2].upgrades[4]) : []
  const budget =
    plotsLeft.reduce((n, i) => n + landCost(i), 0) -
    (plotsLeft.length ? paid : 0) +
    upgrades.reduce((n, price) => n + price, 0)
  await travel(1)
  while (state().coins < budget) await sellPotatoes()
  for (const zone of plotsLeft) {
    await travel(route[rank(zone) - 1])
    await expand(state, update, wait)
  }

  await travel(8)
  const goal = overflow ? 7 : eggsDue(fields[2])
  while (state().stock[0] < goal) {
    const s = state()
    const j = ripe(8, s, Math.floor(Date.now() / 1000), 0)
    if (j < 0) {
      await wait(Math.max(100, Math.min(...plots.map((_, k) => plotEnd(s, k))) * 1000 - Date.now() + 100))
      continue
    }
    await visit(0, plots[j])
    assert.ok(state().stock[0] > s.stock[0])
  }
  const wheat = state().stock[0]
  await travel(2)
  assert.equal(state().stock[0], wheat)
  for (const price of upgrades) {
    const coins = state().coins
    await visit(8, buildSites[2][4], 4)
    assert.equal(state().coins, coins - price)
  }

  const project = () => penAt(state(), Math.floor(Date.now() / 1000))
  const waitForEggs = async () => {
    const { next } = project()
    assert.ok(next, 'Coop is empty or stalled')
    await wait(Math.max(200, next * 1000 - Date.now() + 300))
  }
  if (project().room > 0) await visit(1, feeder)
  if (overflow) {
    for (let n = 0; n < 8 && !project().stored; n++) await waitForEggs()
    const before = project()
    const held = state().stock[2]
    assert.ok(before.stored > 0 && held < capacity(state()))
    // Approach the accessible rim, not the centre of the solid basket.
    await visit(13, { x: basket.x + 1.57, z: basket.z })
    assert.equal(state().site, 63)
    assert.ok(state().stock[2] > held)
    assert.equal(state().stock[2] + state().stalls[0] + state().stalls[1], held + before.stored + before.feed)
  }
  for (let n = 0; n < 12 && state().stock[2] < eggsDue(state()); n++) {
    const { eggs } = project()
    const j = nests.findIndex((_, k) => eggs & (1 << k))
    if (j >= 0) await visit(12, nests[j], j)
    else await waitForEggs()
  }
  const before = state()
  assert.ok(before.stock[2] >= eggsDue(before))
  await visit(7, sale)
  assert.equal(state().stock[2], before.stock[2] - eggsDue(before))
  assert.equal(state().sales, before.sales + 1)
  assert.equal(state().coins, before.coins + eggOrder(before) * products[2])
}
