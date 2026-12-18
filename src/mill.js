import { capacity } from './backpack.js'
// Windmill Fields uses the spare hen and cow slots for waiting and finished
// sacks. Keep the existing flour batch byte and deadline for older saves.
const cycle = 5
export function millAt(s, now) {
  const rate = 1 + s.upgrades[0]
  let queue = s.jobs[0],
    batch = s.jobs[1] & 15,
    ready = s.jobs[2],
    next = s.ready[2]
  if (batch && now >= next) {
    const elapsed = now - next
    const finished = Math.min(queue, Math.floor(elapsed / cycle) * rate)
    ready += batch + finished
    queue -= finished
    batch = Math.min(queue, rate)
    queue -= batch
    next = batch ? now + cycle - (elapsed % cycle) : 0
  }
  const pickup = Math.min(ready, Math.max(0, capacity(s) - s.stock[4]))
  const room = 255 - ready - queue - batch + pickup
  const load = Math.min(Math.floor(s.stock[0] / 3), room)
  return { queue, batch, ready, pickup, next, load, rate, wait: batch ? next - now : 0 }
}

export function applyMill(s, now, upgrading = false) {
  let { queue, batch, ready, next, load, pickup, rate } = millAt(s, now)
  // Buying a mill settles elapsed cycles at the old rate without collecting.
  if (!upgrading) {
    if (!load && !pickup) throw Error('Task unavailable')
    s.stock[4] += pickup
    s.extra += pickup * 3
    ready -= pickup
    s.stock[0] -= load * 3
    queue += load
    if (!batch && queue) {
      batch = Math.min(queue, rate)
      queue -= batch
      next = now + cycle
    }
  }
  s.jobs[0] = queue
  s.jobs[1] = batch ? 0x40 | batch : 0
  s.jobs[2] = ready
  s.ready[2] = next
}
