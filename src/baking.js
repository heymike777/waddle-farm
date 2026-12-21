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

export const ovenSlots = 4

// First batch uses the original save format. The three following recipe
// bytes live in Honeybread's retired feed slots, their speed tiers in jobs[2].
function batches(s) {
  const [quantity, interval, speeds, job] = s.jobs
  if (!quantity || !interval || !job) return []
  const recipe = (job >> 4) - 6
  return [
    { recipe, quantity, interval },
    ...(s.ovenQueue ?? []).map((code, j) => ({
      recipe: code & 3,
      quantity: code >> 2,
      interval: 5 + (code & 3) - ((speeds >> (2 * j)) & 3),
    })),
  ]
}

export function ovenBatch(s, now) {
  const entries = batches(s)
  if (!entries.length) return
  const room = s.stock.map((n) => Math.max(0, capacity(s) - n))
  let end = s.ready[4] - entries[0].interval
  let remaining = 0,
    ready = 0,
    pickup = 0
  for (const entry of entries) {
    const { recipe, quantity, interval } = entry
    const id = (entry.product = 6 + recipe)
    entry.ready = Math.min(quantity, Math.max(0, Math.floor((now - end) / interval)))
    entry.pickup = Math.min(room[id], entry.ready)
    room[id] -= entry.pickup
    entry.next = end + (entry.ready + 1) * interval - now
    end += quantity * interval
    ready += entry.ready
    pickup += entry.pickup
    remaining += quantity
  }
  const current = entries.find((e) => e.ready < e.quantity)
  return {
    entries,
    end,
    ready,
    pickup,
    remaining,
    product: (current ?? entries[0]).product,
    next: current?.next ?? 0,
    left: Math.max(0, end - now),
  }
}

// A pickup can skip a full product and take later pastries. Preserve the
// last finish time so only the elapsed part of the schedule gets shorter.
function saveQueue(s, entries, end) {
  s.jobs.fill(0)
  s.ovenQueue = []
  s.ready[4] = 0
  if (!entries.length) return
  const [head, ...tail] = entries
  const duration = entries.reduce((sum, e) => sum + e.quantity * e.interval, 0)
  s.ready[4] = end - duration + head.interval
  s.jobs[0] = head.quantity
  s.jobs[1] = head.interval
  s.jobs[3] = ((6 + head.recipe) << 4) | 1
  s.ovenQueue = tail.map(({ recipe, quantity, interval }, j) => {
    s.jobs[2] |= (5 + recipe - interval) << (j * 2)
    return bakeArg(recipe, quantity)
  })
}

export function startBatch(s, job, quantity, now) {
  const queue = ovenBatch(s, now)
  if (
    (s.jobs[3] && !queue) ||
    queue?.entries.length >= ovenSlots ||
    job.disabled ||
    quantity > bakeLimit(s, job)
  )
    throw Error('Batch unavailable')
  const interval = bakeTime(s, job.arg)
  const end = Math.max(queue?.end ?? 0, now) + interval * quantity
  for (const [id, n] of job.inputs) s.stock[id] -= n * quantity
  saveQueue(s, [...(queue?.entries ?? []), { recipe: job.arg, quantity, interval }], end)
}

export function collectBatch(s, { entries, end }) {
  for (const e of entries) {
    if (!e.pickup) continue
    s.stock[e.product] += e.pickup
    s.flags |= 1 << e.recipe
    if (e.product === 9) s.extra += e.pickup
    e.quantity -= e.pickup
  }
  saveQueue(
    s,
    entries.filter((e) => e.quantity),
    end,
  )
}
