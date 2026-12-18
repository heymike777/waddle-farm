import test from 'node:test'
import assert from 'node:assert/strict'
import { autosave } from './src/autosave.js'

function setup(checkpoints = 0) {
  let time = 0
  const state = { rev: 12, checkpoints }
  const requests = []
  let run = async (rev) => ({ rev, checkpoints: ++state.checkpoints })
  const controller = autosave({
    state: () => state,
    confirmed: 12,
    commit: (rev) => {
      requests.push(rev)
      return run(rev)
    },
    changed: () => {},
    now: () => time,
  })
  return {
    controller,
    state,
    requests,
    advance: (ms) => {
      time += ms
    },
    setRun: (fn) => {
      run = fn
    },
  }
}

test('periodic backups skip idle time, use the latest revision and allow a final hide', async () => {
  const { controller, state, requests, advance } = setup()
  await controller.save(true)
  state.rev++
  advance(59000)
  await controller.save()
  assert.deepEqual(requests, [])
  advance(1000)
  await controller.save()
  assert.equal(controller.dirty(), false)
  state.rev += 10
  advance(1799999)
  await controller.save()
  assert.deepEqual(requests, [13])
  advance(1)
  await controller.save()
  advance(1800000)
  await controller.save()
  assert.deepEqual(requests, [13, 23])
  state.rev++
  await controller.save(true)
  assert.deepEqual(requests, [13, 23, 24])
  controller.stop()
  state.rev++
  await controller.save(true)
  assert.equal(requests.length, 3)
})

test('coalesce pagehide and visibilitychange and catch up an in-flight batch', async () => {
  const { controller, state, requests, setRun } = setup()
  let finish
  setRun(
    (rev) =>
      new Promise((resolve) => {
        finish = () => resolve({ rev, checkpoints: 1 })
      }),
  )
  state.rev++
  const first = controller.save(true)
  await controller.save(true)
  assert.deepEqual(requests, [13])
  state.rev++
  await controller.save(true)
  setRun(async (rev) => ({ rev, checkpoints: 2 }))
  finish()
  await first
  assert.deepEqual(requests, [13, 14])
  assert.equal(controller.dirty(), false)
})

test('retry a failed snapshot without acknowledging it or replaying gameplay', async () => {
  const { controller, state, requests, setRun, advance } = setup()
  state.rev++
  setRun(async () => {
    throw Error('network')
  })
  await controller.save(true)
  assert.match(controller.status(), /Retrying/)
  assert.equal(controller.dirty(), true)
  advance(59999)
  await controller.save()
  assert.equal(requests.length, 1)
  setRun(async (rev) => ({ rev, checkpoints: 1 }))
  advance(1)
  await controller.save()
  assert.equal(controller.status(), 'Saved to Solana Devnet')
  assert.deepEqual(requests, [13, 13])
})

test('existing delegations keep the final slot for leaving and respect the hard limit', async () => {
  const { controller, state, requests, advance } = setup(9)
  state.rev++
  advance(1800000)
  await controller.save()
  assert.equal(requests.length, 0)
  await controller.save(true)
  state.rev++
  await controller.save(true)
  assert.equal(requests.length, 1)
  assert.match(controller.status(), /limit/)
})
