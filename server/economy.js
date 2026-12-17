import { catalog, slots, wardrobe } from '../src/wardrobe.js'
import { orderSize, price, queueDelay } from '../src/market.js'
import {
  capacityFor,
  harvestDelay,
  harvestRadius,
  plotAt,
  regrow,
  sale,
  saleRadius,
  speedLimit,
  throwDelay,
} from '../src/rules.js'

export class InvalidAction extends Error {}

function outfit(state, { character, look, cost }) {
  if (
    !catalog.characters.some((c) => c.id === character) ||
    !look ||
    Object.keys(look).length !== slots.length ||
    !slots.every((slot) => catalog[slot].some((item) => item.id === look[slot]))
  )
    throw new InvalidAction()
  const profile = wardrobe(null, state.profile)
  if (!profile.apply(character, look, cost)) throw new InvalidAction()
  state.profile = profile.snapshot()
}

// Tutorial coins are a fixed, non-withdrawable starter grant, once per wallet.
// Never import balances, unlocks or orders from the demo.
export function newFarm(now, freeLook) {
  const state = {
    sales: 1,
    received: 0,
    inventory: 0,
    ready: Array(20).fill(0),
    position: { ...sale, at: now },
    pickAt: 0,
    throwAt: 0,
    profile: wardrobe().snapshot(),
  }
  if (freeLook) outfit(state, { ...freeLook, cost: 0 })
  state.profile.coins = price * orderSize(0)
  return state
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

export function advance(state, actions, now, earliest = now - 8000) {
  if (!Array.isArray(actions) || !actions.length || actions.length > 32) throw new InvalidAction()
  for (const action of actions) {
    if (!action || typeof action !== 'object') throw new InvalidAction()
    if (action.type === 'outfit') {
      outfit(state, action)
      continue
    }
    const { x, z, at, plot } = action
    // Allow small delivery jitter, never accumulate time credit across requests.
    if (
      !Number.isSafeInteger(at) ||
      at > now + 250 ||
      at < earliest ||
      !Number.isFinite(x) ||
      !Number.isFinite(z) ||
      at < state.position.at ||
      distance(state.position, action) > (speedLimit * (at - state.position.at + 1)) / 1000 + 0.01
    )
      throw new InvalidAction()
    if (action.type === 'pick') {
      if (
        !Number.isInteger(plot) ||
        plot < 0 ||
        plot >= state.ready.length ||
        distance(action, plotAt(plot)) > harvestRadius ||
        state.inventory >= capacityFor(state.sales) ||
        at < state.ready[plot] ||
        at < state.pickAt
      )
        throw new InvalidAction()
      state.pickAt = at + harvestDelay * 1000
      state.ready[plot] = at + regrow * 1000
      state.inventory++
    } else if (action.type === 'give') {
      if (distance(action, sale) > saleRadius || state.inventory < 1 || at < state.throwAt)
        throw new InvalidAction()
      state.inventory--
      state.throwAt = at + throwDelay * 1000
      const required = orderSize(state.sales)
      if (++state.received === required) {
        state.profile.coins += required * price
        state.sales++
        state.received = 0
        state.throwAt = at + Math.round(queueDelay * 1000)
      }
    } else throw new InvalidAction()
    state.position = { x, z, at }
  }
  return state
}

export function verifyTrial(started, actions, now) {
  const size = orderSize(0)
  if (!Array.isArray(actions) || actions.length !== size || actions.some((a) => a?.type !== 'give'))
    throw new InvalidAction()
  const demo = newFarm(started)
  demo.sales = 0
  demo.profile.coins = 0
  demo.inventory = size
  demo.position = { x: 0, z: 0.81, at: started }
  // A player can walk away partway through the tutorial and return later.
  advance(demo, actions, now, started)
  if (demo.sales !== 1) throw new InvalidAction()
  return demo.profile.coins
}
