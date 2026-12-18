// Use only a disposable Devnet keypair. No browser extension or server needed.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { sessionSigner, storeFor, farmFor, rpc, program } from '../src/chain.js'
import { backendRpc } from './backend-rpc.mjs'
import { penAt, basket, feeder, nests, eggsDue } from '../src/coop.js'
import { capacity } from '../src/backpack.js'
import { landCost, landPad, pads } from '../src/estate.js'
import { plotAt, sale } from '../src/rules.js'
import { orderSize, soldCarrots } from '../src/market.js'
import { setTimeout as wait } from 'node:timers/promises'
import { catalog } from '../src/catalog.js'
const owner = sessionSigner(
  Uint8Array.from(JSON.parse(readFileSync('program/target/test-keypair.json'))).slice(0, 32),
)
let session = sessionSigner()
const store = await storeFor(owner.wallet, backendRpc)
const farm = await farmFor(owner.wallet, backendRpc)
const balance = async () =>
  (await rpc(backendRpc, 'getBalance', owner.wallet, { commitment: 'confirmed' })).value
const before = await balance()
console.log({ wallet: owner.wallet, lamports: before, collection: store.collection, farm: farm.farm })
assert.ok(
  (
    await rpc(backendRpc, 'getAccountInfo', program, {
      encoding: 'base64',
      dataSlice: { offset: 0, length: 0 },
      commitment: 'confirmed',
    })
  ).value?.executable,
  'Program missing',
)
if (process.argv.includes('--shop')) {
  console.log('collection', await store.bootstrap(owner))
  const ids = await store.owned()
  console.log('Owned', ids)
  if (!ids.includes('sprout')) {
    console.log('mint', await store.buy(owner, [catalog.hats[2]]))
    assert.ok((await store.owned()).includes('sprout'))
  }
  console.log('shop cost', before - (await balance()))
} else {
  let state = await farm.open(session, owner, true)
  console.log('delegated', state.rev, state.coins, 'lamports', before - (await balance()))
  if (process.argv.includes('--rotate')) {
    const prior = state
    session = sessionSigner()
    state = await farm.open(session, owner)
    assert.equal(state.rev, prior.rev + 1)
    assert.equal(state.coins, prior.coins)
    assert.equal(state.session, session.wallet)
    assert.deepEqual(await farm.open(session), state)
    console.log('Reconnected with a fresh session')
  }
  async function update(op, actions) {
    const start = performance.now()
    state = await farm.update(session, state.rev, op, actions)
    console.log(
      'rev',
      state.rev,
      'coins',
      state.coins,
      'inventory',
      state.inventory,
      'worker',
      state.worker,
      'ms',
      Math.round(performance.now() - start),
    )
  }
  if (!state.active && state.sales === 1 && !state.inventory && !state.received && !state.worker) {
    await wait(2400)
    await update(
      1,
      [0, 1, 2, 3].map((plot) => ({
        type: 'pick',
        plot,
        ...plotAt(plot),
        at: Date.now() - 450 + 150 * plot,
      })),
    )
    assert.equal(state.inventory, 4)
    await wait(2100)
    await update(
      1,
      [0, 1].map((i) => ({ type: 'give', ...sale, at: Date.now() - 160 + 160 * i })),
    )
    assert.equal(state.coins, 24)
    await wait(1550)
    await update(
      1,
      [0, 1].map((i) => ({ type: 'give', ...sale, at: Date.now() - 160 + 160 * i })),
    )
    await wait(2300)
    await update(1, [{ type: 'pick', plot: 7, ...plotAt(7), at: Date.now() }])
    await wait(2100)
    await update(1, [{ type: 'give', ...sale, at: Date.now() }])
    assert.equal(state.coins, 36)
    await wait(2500)
    await update(1, [{ type: 'pad', plot: 0, ...pads[0], at: Date.now() }])
    assert.equal(state.coins, 16)
    assert.equal(state.bag, 1)
  }
  if (process.argv.includes('--adventure')) {
    if (state.version < 3) {
      await update(3)
      state = await farm.open(session, owner)
    }
    assert.equal(state.version, 3)
    console.log('Adventure', state.active, state.sales, state.xp, state.stars)
    async function deliver() {
      const count = Math.min(capacity(state), orderSize(state.sales) - state.received)
      const plots = !state.active
        ? [0, 1, 2, 3, 7, 6]
        : state.sales % 2
          ? [2, 3, 7, 6, 10, 11]
          : [0, 1, 5, 4, 8, 9]
      const actions = []
      const needed = plots.slice(0, Math.max(0, count - state.inventory))
      // Start a fresh action batch once every plant is ripe.
      await wait(Math.max(2500, ...needed.map((plot) => state.ready[plot] - Date.now() + 50)))
      for (const plot of needed) {
        await wait(250)
        actions.push({ type: 'pick', plot, ...plotAt(plot), at: Date.now() })
      }
      await wait(2500)
      for (let i = 0; i < count; i++) {
        await wait(165)
        actions.push({ type: 'give', ...sale, at: Date.now() })
      }
      await update(1, actions)
    }
    async function openNext() {
      const plot = state.active + 1
      if (state.frontier >= plot) return
      while (state.coins < landCost(plot) - state.paid) await deliver()
      const expected = state.coins + state.paid - landCost(plot)
      await wait(2400)
      while (state.frontier < plot) {
        await update(12, { ...landPad, plot, at: Date.now() })
      }
      assert.equal(state.coins, expected)
      assert.equal(state.paid, 0)
    }
    if (process.argv.includes('--estate')) {
      if (state.active === 1) await update(7, 0)
      assert.equal(state.active, 0)
      await openNext()
      const initial = state.coins
      const sizes = state.fields.slice(0, 2).map((f) => orderSize(f.sales))
      const [a, b] = sizes
      assert.ok(state.fields.slice(0, 2).every((f, i) => !f.received && f.inventory <= sizes[i]))
      assert.ok(Math.max(a, b) <= capacity(state))
      const batch = async (type, count) => {
        await wait(2400)
        const actions = []
        for (const plot of [0, 1, 2, 3, 7, 6].slice(0, count)) {
          await wait(180)
          actions.push({ type, plot, ...(type === 'give' ? sale : plotAt(plot)), at: Date.now() })
        }
        await update(1, actions)
      }
      if (a > state.inventory) await batch('pick', a - state.inventory)
      await update(7, 1)
      if (b > state.inventory) await batch('pick', b - state.inventory)
      assert.deepEqual(
        state.fields.slice(0, 2).map((f) => f.inventory),
        sizes,
      )
      await batch('give', b)
      assert.equal(state.coins, initial + 6 * b)
      await update(7, 0)
      assert.equal(state.inventory, a)
      await batch('give', a)
      assert.equal(state.coins, initial + 6 * b + 4 * a)
      console.log('Mixed bag, separate sales and pooled coins OK', sizes)
    }
    if (!state.active) {
      while (soldCarrots(state.sales) < 50) await deliver()
      await openNext()
      await update(7, 1)
    }
    assert.equal(state.active, 1)
    const valley = state.fields[0]
    assert.ok(state.stars[0] & 1)
    if (!state.sales) {
      const prior = state.coins
      await deliver()
      assert.equal(state.coins, prior + 24)
      await deliver()
      assert.equal(state.coins, prior + 36)
    }
    if (process.argv.includes('--coop')) {
      while (state.sales < 20) await deliver()
      await openNext()
      await update(7, 2)
      assert.equal(state.active, 2)
      async function visit(op, point, arg = 0) {
        await wait(1800)
        await update(10, { op, arg, ...point, at: Date.now() })
      }
      if (process.argv.includes('--basket')) {
        // Use the ordinary harvesting and movement instructions on a test profile.
        const project = () => penAt(state, Math.floor(Date.now() / 1000))
        for (let n = 0; n < 8 && !project().stored && project().feed < 8; n++) {
          if (state.stock[0]) await visit(1, feeder)
          else {
            await wait(Math.max(0, state.ready[0] * 1000 - Date.now() + 100))
            await visit(0, { x: -2.1, z: -5.3 })
          }
        }
        for (let n = 0; n < 5 && !project().stored && project().next; n++)
          await wait(Math.max(100, project().next * 1000 - Date.now() + 100))
        const before = project()
        assert.ok(before.stored > 0 && state.stock[2] < capacity(state))
        const held = state.stock[2]
        await visit(13, basket)
        assert.ok(state.stock[2] > held && state.stock[2] <= capacity(state))
        assert.equal(state.site, 63)
        assert.equal(state.stock[2] + state.stalls[0] + state.stalls[1], held + before.stored + before.feed)
        console.log('Verified overflow pickup with six occupied nests', state.stock[2] - held)
      }
      const priorSales = state.sales
      for (let n = 0; n < 12 && state.stock[2] < eggsDue(state); n++) {
        const { eggs, next } = penAt(state, Math.floor(Date.now() / 1000))
        const j = nests.findIndex((p, k) => eggs & (1 << k))
        if (j >= 0) await visit(12, nests[j], j)
        else if (next) await wait(Math.max(100, next * 1000 - Date.now() + 100))
        else if (state.stock[0]) await visit(1, feeder)
        else {
          await wait(Math.max(0, state.ready[0] * 1000 - Date.now() + 100))
          await visit(0, { x: -2.1, z: -5.3 })
        }
      }
      await visit(7, sale)
      assert.equal(state.sales, priorSales + 1)
    }
    const hills = state.fields[1]
    await update(7, 0)
    assert.deepEqual(state.fields.slice(0, 2), [
      { ...valley, coins: state.coins },
      { ...hills, coins: 0 },
    ])
    console.log('Returned', state.active, state.xp, state.stars)
  }
  const prior = state
  await update(3)
  assert.deepEqual(state.fields, prior.fields)
  assert.equal(state.xp, prior.xp)
  assert.equal(state.frontier, prior.frontier)
  assert.equal(state.paid, prior.paid)
  console.log('Committed to Devnet, net cost', before - (await balance()))
}
