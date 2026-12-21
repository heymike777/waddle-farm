import { jobsFor, jobPoint, atJob } from './chapter.js'
import { walkWorker } from './worker-motion.js'
import { penObstacles } from './pen-fences.js'
import { gather } from './work-sites.js'

// A generalist runs the same production graph as a player. Only the small
// personal inventory is private. All crops, work queues and customers are shared.
export function assistant() {
  return { x: 0.6, z: -1.1, radius: 0.82, angle: 0, walk: 0, phase: 0, wait: 0 }
}
export function stepAssistant(h, s, i, dt, at, player) {
  h.walk = 0
  h.wait = Math.max(0, h.wait - dt)
  const hand = s.assistant
  if (h.wait || h.busy || !hand) return
  const t = Math.floor(at / 1000)
  const worker = { ...s, bag: 0, stock: hand.stock }
  const plan = jobsFor(i, worker, t, i === 9 ? s.sales % 4 : 0)
  // Dispatch a bread batch even while the local customer wants pastry.
  let job = h.bakeForDepot ? plan.list.find((j) => j.op === 4) : plan.next
  if (i === 9 && !job) {
    for (let k = 0; k < 4 && !job; k++) job = jobsFor(i, worker, t, k).next
  }
  if (!job || job.disabled || job.batch) return
  const { op } = job
  const q = jobPoint(i, worker, job, t)
  if (!q) return
  const reach = op === 12 ? 0.435 : op === 13 ? 0.9 : op === 7 ? 0.92 : 0.74
  if (h.point?.center !== q) {
    h.point = { ...q, center: q, reach }
    // Approach the rim, not the solid basket.
    if (op === 13) h.point.x += 0.88
  }
  if (!walkWorker(h, dt, 3.15, h.point, player, penObstacles(i, s)) || t < hand.at + 2) return
  const p = { x: h.x, z: h.z, at }
  const task = op === 0 || op === 6 ? gather(i, worker, p) : atJob(i, worker, job, p) && job
  if (!task) return
  return { ...p, zone: i, op: 20 + task.op, arg: task.arg }
}
