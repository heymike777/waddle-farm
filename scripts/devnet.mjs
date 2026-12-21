// Use only a disposable Devnet keypair. No browser extension or server needed.
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {
  sessionSigner,
  storeFor,
  farmFor,
  rpc,
  program,
  decodeFarm,
  rollupTime,
  truckFarms,
} from '../src/chain.js'
import { rankFarms, shipment, truckDay } from '../src/truck.js'
import { requiredIds } from '../src/skin-store.js'
import { backendRpc } from './backend-rpc.mjs'
import { coopRun, expand } from './coop-run.mjs'
import { capacity } from '../src/backpack.js'
import { landCost, pads } from '../src/estate.js'
import { plotAt, sale, speedLimit } from '../src/rules.js'
import { orderSize, soldCarrots } from '../src/market.js'
import { setTimeout as wait } from 'node:timers/promises'
import { catalog } from '../src/catalog.js'
assert.equal(
  await rpc(backendRpc, 'getGenesisHash'),
  'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG',
  'Devnet only',
)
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
if (process.argv.includes('--verify')) {
  // Read only. Check the final L1 account using a new client without a session.
  const row = (
    await rpc(backendRpc, 'getAccountInfo', farm.farm, { encoding: 'base64', commitment: 'confirmed' })
  ).value
  assert.equal(row?.owner, program, 'Save and sign out before verifying the Solana account')
  const s = decodeFarm(Uint8Array.from(Buffer.from(row.data[0], 'base64')), owner.wallet)
  const proofs = await store.proofs()
  if (s.wardrobe) {
    const { character, looks } = s.wardrobe
    for (const id of requiredIds(character, looks[character]))
      assert.ok(proofs.has(id), 'Missing Core asset: ' + id)
  }
  const board = await truckFarms(backendRpc)
  assert.ok(!board.partial, 'Leaderboard RPC returned incomplete data')
  const day = truckDay(await rollupTime())
  const trip = shipment(s.truck, day)
  for (const previous of [false, true]) {
    const rows = rankFarms(board.farms, day, previous).filter((r) => r.wallet === owner.wallet)
    const points = previous ? trip.previous : trip.score
    assert.equal(rows.length, Number(points > 0))
    assert.equal(rows[0]?.points ?? 0, points)
  }
  console.log('Solana restore, wardrobe and both weekly standings OK', {
    rev: s.rev,
    coins: s.coins,
    character: s.wardrobe?.character,
    completed: trip.completed,
    score: trip.score,
    previous: trip.previous,
  })
} else if (process.argv.includes('--shop')) {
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
    assert.deepEqual(state.fields, prior.fields)
    assert.deepEqual(state.wardrobe, prior.wardrobe)
    assert.deepEqual(state.truck, prior.truck)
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
      'zone',
      state.active,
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
    function walkTime(point) {
      const { x, z, at } = state.position
      return at + Math.ceil((1000 * Math.hypot(point.x - x, point.z - z)) / speedLimit) + 50 - Date.now()
    }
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
      await wait(
        Math.max(
          2500,
          walkTime(needed.length ? plotAt(needed[0]) : sale),
          ...needed.map((plot) => state.ready[plot] - Date.now() + 50),
        ),
      )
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
    async function openHills() {
      if (state.frontier >= 1) return
      while (state.coins < landCost(1) - state.paid) await deliver()
      await expand(() => state, update)
    }
    if (state.active > 1) await update(7, 0)
    if (process.argv.includes('--estate')) {
      if (state.active === 1) await update(7, 0)
      assert.equal(state.active, 0)
      await openHills()
      const initial = state.coins
      const sizes = state.fields.slice(0, 2).map((f) => orderSize(f.sales))
      const [a, b] = sizes
      assert.ok(state.fields.slice(0, 2).every((f, i) => !f.received && f.inventory <= sizes[i]))
      assert.ok(Math.max(a, b) <= capacity(state))
      const batch = async (type, count) => {
        const plots = [0, 1, 2, 3, 7, 6].slice(0, count)
        const ready = type === 'pick' ? plots.map((j) => state.ready[j]) : [state.throwAt]
        await wait(
          Math.max(2400, walkTime(type === 'pick' ? plotAt(0) : sale), Math.max(...ready) - Date.now() + 50),
        )
        const actions = []
        for (const plot of plots) {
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
      await openHills()
      await update(7, 1)
    }
    assert.equal(state.active, 1)
    assert.ok(state.stars[0] & 1)
    if (!state.sales) {
      const prior = state.coins
      await deliver()
      assert.equal(state.coins, prior + 24)
      await deliver()
      assert.equal(state.coins, prior + 36)
    }
    if (process.argv.includes('--coop')) {
      await coopRun(() => state, update, deliver, process.argv.includes('--basket'))
      console.log('Wheat delivery, egg collection and paid order OK')
    }
    const [valley, hills] = state.fields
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
  assert.deepEqual(state.wardrobe, prior.wardrobe)
  assert.deepEqual(state.truck, prior.truck)
  assert.equal(state.xp, prior.xp)
  assert.equal(state.frontier, prior.frontier)
  assert.equal(state.paid, prior.paid)
  console.log('Committed to Devnet, net cost', before - (await balance()))
}
