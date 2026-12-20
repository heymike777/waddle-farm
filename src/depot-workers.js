import { bins, imports, limit, sitesAt, needsStock, reserve } from './supply.js'
import { walkWorker } from './worker-motion.js'
import { penObstacles } from './pen-fences.js'
import { ripe, plots, gather } from './work-sites.js'
import { onShift } from './economy.js'
import { sale } from './rules.js'
export function worker(p) {
  return { ...p, angle: 0, walk: 0, phase: 0, radius: 0.8 }
}
export function grainShift(grain, s, dt, player, send) {
  const fields = s.fields,
    now = Math.floor(Date.now() / 1000)
  const f = fields[8],
    d = f.depot
  for (const r of [0, 1]) {
    if (!onShift(f, r * 4, now)) {
      grain[r] = null
      continue
    }
    const h = (grain[r] ??= worker({ x: 1.55, z: -0.82 }))
    h.walk = 0
    h.received = d.loads[r]
    if (!(f.flags & (1 << (r * 4)))) continue
    const plot = ripe(8, f, now, 0)
    const waiting = needsStock(fields, 8, now) && d.stock[0] < reserve(d) + 5
    const op = r
      ? d.loads[r]
        ? 13
        : !waiting && d.stock[0] > reserve(d)
          ? 12
          : null
      : d.loads[r] && (plot < 0 || d.loads[r] >= 6)
        ? 11
        : plot >= 0
          ? 10
          : null
    if (op === null || (op === 11 && d.stock[0] >= limit(d))) continue
    const point = op === 10 ? plots[plot] : op === 13 ? sale : sitesAt(8)[r]
    if (
      walkWorker(h, dt, 3.3, point, s.active === 8 ? player : null) &&
      now >= d.times[r] + 2 &&
      (op !== 10 || gather(8, { ...f, stock: Array(12).fill(0) }, { ...h, at: now * 1000 }))
    )
      send(h, 8, op)
  }
}
// Pen and workshop staff. Garden trips are planned in stepHand so a depot
// visit can't interrupt a harvest animation or divert a basket meant for sale.
export function detour(h, i, fields, dt, player, send) {
  if (i < 2) return false
  const f = fields[i],
    now = Math.floor(Date.now() / 1000),
    d = f.depot
  if (!d) return false
  const id = bins[i][0]
  const stock = f.assistant?.stock
  const load = i < 4 ? h.role && f.jobs[2] : stock?.[id]
  const supply = i !== 9 && needsStock(fields, i, now)
  h.bakeForDepot = i === 6 && supply
  const put = load && supply
  const take =
    (i === 2 && !h.role && !f.jobs[1] && d.stock[0] && f.stalls[0] < 60) ||
    (stock &&
      imports(i).some(
        (k) => d.stock[k] && stock[k] < ({ 0: 3, 1: 3, 2: 2, 4: 3, 5: 4, 6: 4, 11: 4 }[k] ?? 1),
      ))
  if (!put && !take) return false
  const last = i < 4 ? f.handTimes[h.role] : f.assistant.at
  h.walk = 0
  if (walkWorker(h, dt, 3.2, sitesAt(i)[put ? 0 : 1], player, penObstacles(i, f)) && now >= last + 2)
    send(h, i, put ? 8 : 9)
  return true
}
