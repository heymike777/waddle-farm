import { test } from 'node:test'
import assert from 'node:assert/strict'
import { verifyTruckReward } from './src/truck-reward.js'

function setup(completed, checkpoints = 0) {
  const session = {}
  const state = { rev: 99, checkpoints, truck: { completed } }
  let confirmed = 0
  const farm = {
    committedTrucks: async () => confirmed,
    async checkpoint(signer, revision) {
      assert.equal(signer, session)
      assert.equal(revision, state.rev)
      state.checkpoints++
      confirmed = state.truck.completed
      return { truck: { completed: confirmed } }
    },
  }
  return { farm, session, state }
}

test('Loader only checkpoints an explicit claim missing its proof on Solana', async () => {
  const live = setup(3, 9)
  await verifyTruckReward(live.farm, 3, live)
  assert.equal(live.state.checkpoints, 10)
  live.state.rev++
  await verifyTruckReward(live.farm, 3, live)
  await verifyTruckReward(live.farm, 3, null)
  assert.equal(live.state.checkpoints, 10)
})

test('ineligible claims, local progress and exhausted legacy budgets never send checkpoints', async () => {
  const live = setup(2)
  await assert.rejects(verifyTruckReward(live.farm, 3, live), /More full trucks/)
  await assert.rejects(verifyTruckReward(live.farm, 3, null), /Save to Solana/)
  assert.equal(live.state.checkpoints, 0)
  const legacy = setup(3, 10)
  await assert.rejects(verifyTruckReward(legacy.farm, 3, legacy), /Save to Solana/)
  assert.equal(legacy.state.checkpoints, 10)
})

test('an unconfirmed or stale snapshot cannot authorize a reward', async () => {
  const live = setup(3)
  live.farm.checkpoint = async () => ({ truck: { completed: 2 } })
  await assert.rejects(verifyTruckReward(live.farm, 3, live), /Save to Solana/)
  live.farm.checkpoint = async () => {
    throw Error('Solana checkpoint pending')
  }
  await assert.rejects(verifyTruckReward(live.farm, 3, live), /pending/)
})
