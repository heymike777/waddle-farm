import { capacity } from './backpack.js'

// The action byte holds the quantity in its upper six bits and the recipe
// in the lower two. Zero quantity is the original single-item action.
export const bakeTime = (s, recipe) => 5 + recipe - s.upgrades[0]
export const bakeLimit = (s, job) => Math.min(63, ...job.inputs.map(([id, n]) => Math.floor(s.stock[id] / n)))

export function bakeArg(recipe, quantity) {
  if (
    !Number.isInteger(recipe) ||
    recipe < 0 ||
    recipe > 3 ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 63
  )
    throw Error('Invalid oven batch')
  return quantity * 4 + recipe
}

// Store the first uncollected finish time. Partial pickups move the cursor
// forward by exactly the time those items cost, even after a long absence.
export function ovenBatch(s, now) {
  const [remaining, interval, , job] = s.jobs
  if (!remaining || !interval || !job) return
  const product = job >> 4
  const first = s.ready[4]
  const ready = Math.max(0, Math.min(remaining, 1 + Math.floor((now - first) / interval)))
  const pickup = Math.min(ready, Math.max(0, capacity(s) - s.stock[product]))
  const next = ready < remaining ? first + ready * interval - now : 0
  return {
    product,
    remaining,
    ready,
    pickup,
    next,
    left: Math.max(0, first + (remaining - 1) * interval - now),
  }
}

export function startBatch(s, job, quantity, now) {
  if (s.jobs[3] || job.disabled || quantity > bakeLimit(s, job)) throw Error('Batch unavailable')
  for (const [id, n] of job.inputs) s.stock[id] -= n * quantity
  s.jobs[0] = quantity
  s.jobs[1] = bakeTime(s, job.arg)
  s.jobs[3] = (job.product << 4) | 1
  s.ready[4] = now + s.jobs[1]
}

export function collectBatch(s, { product, pickup }) {
  s.stock[product] += pickup
  s.flags |= 1 << (product - 6)
  if (product === 9) s.extra += pickup
  s.jobs[0] -= pickup
  if (s.jobs[0]) s.ready[4] += pickup * s.jobs[1]
  else s.jobs[1] = s.jobs[3] = s.ready[4] = 0
}
