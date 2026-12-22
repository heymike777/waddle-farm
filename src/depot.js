import {
  bins,
  couriers,
  imports,
  limit,
  quote,
  hireOp,
  cartLimits,
  sitesAt,
  source,
  dispatchOrder,
  journey,
} from './supply.js'
import { entrances, modes, warehouseState } from './warehouse.js'
import { gateway, crate } from './warehouse-art.js'
import { itinerary, offset } from './roads.js'
import { icons } from './chapter.js'
import { beaver, workCap } from './beaver.js'
import { goods } from './chapter-art.js'
import { group, box, cyl, shade, PI } from './toys.js'
import { walkWorker } from './worker-motion.js'
import { penObstacles } from './pen-fences.js'
import { nearSite } from './work-sites.js'
import { grainShift, worker } from './depot-workers.js'
const symbols = [...icons, '🥔']
const pads = (i) =>
  sitesAt(i).map((p, j) => (j === 0 ? entrances.get(i) : j >= 4 && couriers.includes(i) ? p : null))
const gold = 0xffbb49,
  wood = 0x9e4d22
function wagon(parent) {
  const g = group(parent)
  for (const side of [-1, 1]) {
    const wheel = cyl(g, 0x563320, side * 0.51, 0.25, 0, 0.26, 0.115)
    wheel.rotation.z = PI / 2
    cyl(g, gold, side * 0.58, 0.25, 0, 0.115, 0.06).rotation.z = PI / 2
    box(g, wood, side * 0.3, 0.42, 0.66, 0.08, 0.08, 1.4)
  }
  crate(g, 0, 0.48, 0)
  return g
}
export function depotArt(world, actors, i) {
  const points = pads(i)
  const door = entrances.get(i)
  if (door) gateway(world, door)
  else {
    // Drop-off for the workers only. No duplicate shop or invisible player actions.
    const dock = group(world, 5.13, 0, couriers.includes(i) ? -4.8 : -2.62)
    shade(dock, 0, 0, 3.55, 1.56)
    box(dock, wood, 0, 0.12, 0, 2.95, 0.24, 1.12)
    for (const x of [-0.88, 0, 0.88]) crate(dock, x, 0.53, 0)
    crate(dock, 0.44, 1.07, 0)
  }
  for (const [j, p] of points.entries()) {
    if (j < 4 || !p) continue
    const pad = group(world, p.x, 0, p.z)
    shade(pad, 0, 0, 1.9, 1.68)
    box(pad, wood, 0, 0.031, 0, 1.46, 0.154, 1.35, 0.075)
    box(pad, 0xffdb82, 0, 0.11, 0, 1.44, 0.095, 1.33, 0.047)
    box(pad, j === 4 ? 0x8ac329 : 0xee8d26, 0, 0.16, 0, 1.32, 0.08, 1.21, 0.04)
    if (j === 4) workCap(group(pad, 0, 0.54, 0))
    else wagon(pad).scale.setScalar(0.78)
  }
  const hands = i === 8 ? [0, 1].map((j) => beaver(actors, j, false, (p) => goods(p, 0))) : []
  return (workers, t) => {
    for (const [j, b] of hands.entries()) {
      const h = workers[j]
      if (!h) b.base.position.y = -60
      else {
        b.animate(t, h)
        b.base.scale.setScalar(0.8)
        if (h.z < -3 && h.x < 0) b.base.position.y = 0.53
      }
    }
  }
}
export function depotSigns(aim, parent = document.body) {
  const signs = Array.from({ length: 7 }, (_, j) => {
    const el = document.createElement('span')
    el.className = 'site-tag logistics'
    if (aim) el.dataset.depot = j
    if (j === 0) el.classList.add('entrance')
    if (j === 6) el.classList.add('contents')
    el.hidden = true
    parent.append(el)
    return el
  })
  let previous, revision, second
  let current = []
  function project(s, player, screen) {
    const i = s?.active,
      d = s?.depot,
      t = Math.floor(Date.now() / 1000)
    const far = !d || Math.hypot(player.x - (i ? 5.1 : -3.58), player.z - (i ? -3.35 : 3.3)) > 5.5
    if (!d) {
      current = []
      previous = -1
      for (const el of signs) el.hidden = true
      return
    }
    if (previous !== i || revision !== s.rev || second !== t) {
      current = pads(i)
      previous = i
      revision = s.rev
      second = t
      const price = (op) => quote(i, d, op === 4 ? hireOp(d, t) : op, t)
      const shifts = [d, d.second].filter((c) => c?.until > t)
      const clock = (c) => {
        const sec = c.until - t
        return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0')
      }
      const w = warehouseState(s.fields)
      const names = [
        'Enter warehouse  ›\n' + modes[w.policy],
        '',
        '',
        '',
        price(4)
          ? (shifts.length ? 'Transporter +1' : 'Transporter') + '\n10m · ' + price(4) + ' 🪙'
          : 'On shift · 2/2',
        price(5) ? 'Carts ×' + cartLimits[d.cart + 1] + '\n' + price(5) + ' 🪙' : 'Max carts',
      ]
      const contents = (couriers.includes(i) ? imports(i) : bins[i])
        .map((id) => symbols[id] + d.stock[id])
        .join(' ')
      const line = [d, d.second]
        .map((c, k) => {
          if (!c || !(c.until > t || c.load)) return ''
          const label = c.until > t ? clock(c) : 'Last trip'
          return '\nCart ' + (k + 1) + ' · ' + label + (c.load ? ' → ' + symbols[c.id] + c.load : '')
        })
        .join('')
      signs.forEach((el, j) => {
        el.textContent =
          j === 6 ? (couriers.includes(i) ? 'Delivered' : 'In storage') + ' · ' + contents + line : names[j]
        el.classList.toggle('cost', j >= 4 && !!price(j))
      })
    }
    for (const [j, el] of signs.entries()) {
      const top = j === 6
      const point = top
        ? entrances.has(i)
          ? couriers.includes(i)
            ? { x: 5.1, z: -7.36 }
            : null
          : { x: 5.13, z: couriers.includes(i) ? -4.8 : -2.62 }
        : current[j]
      if (!point || (!top && j !== 0 && far)) {
        if (!el.hidden) el.hidden = true
        continue
      }
      // On phones, the land price and the west entrance share a column.
      const doorHeight = i === 0 && innerWidth < innerHeight ? 0.96 : 2.23
      const { x, y } = screen(point, top ? 1.65 : j === 0 ? doorHeight : -0.23)
      // Avoid showing and measuring an offscreen label just to hide it again.
      const hidden = x < 0 || x > innerWidth || y < 85 || y > innerHeight - 12
      if (hidden !== el.hidden) el.hidden = hidden
      if (hidden) continue
      const head = screen(player, 2.38)
      const feet = screen(player, 0.04)
      const covered =
        Math.abs(x - head.x) < el.offsetWidth / 2 + (feet.y - head.y) * 0.35 &&
        y < head.y + (feet.y - head.y) * 0.94 &&
        y > head.y - el.offsetHeight * 0.6
      el.style.opacity = covered ? 0 : 1
      el.style.transform = 'translate(-50%,-50%) translate(' + x + 'px,' + y + 'px)'
    }
  }
  function hit(e, x, z) {
    const k = signs.findIndex((el) => {
      if (el.hidden || el.style.opacity === '0') return false
      const r = el.getBoundingClientRect()
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    })
    const door = current[0]
    const building =
      door && Math.abs(x - door.x - (door.x < 0 ? -1.62 : 0)) < 1.76 && Math.abs(z - door.z + 3.35) < 2.4
    const p =
      k >= 0 ? current[k] : current.find((q) => q && nearSite({ x, z }, q, 720)) || (building ? door : null)
    if (p) {
      aim(p.x, p.z)
      return true
    }
  }
  return { project, hit }
}

export function logistics(actors) {
  const grain = []
  const carts = couriers.flatMap((i) =>
    [false, true].map((second) => {
      const b = beaver(actors, i + Number(second), false, () => {})
      const cart = wagon(b.base)
      cart.position.z = -1.04
      const goodsById = imports(i).map((id) => goods(cart, id))
      b.base.position.y = -60
      b.base.scale.setScalar(0.72)
      return { b, i, second, goodsById }
    }),
  )
  const claimed = new Set()
  function tick(s, dt, t, player, send) {
    const time = Date.now() / 1000
    const now = Math.floor(time)
    const fields = s.fields
    claimed.clear()
    for (const c of dispatchOrder(carts, fields, now)) {
      const { b, i, second, goodsById } = c,
        depot = fields[i].depot,
        d = second ? depot.second : depot
      b.base.position.y = -60
      if (!d) continue
      const request = c.request
      // Allow the priority cart to walk the last metre before a cart already
      // at the pickup point takes the load. Release it if the path is blocked.
      const waiting = request && claimed.has(request.id)
      if (!request) c.pickup = undefined
      else if (!waiting && time >= d.arrival + 0.55) {
        if (c.pickup !== request.id) {
          c.pickup = request.id
          c.holdUntil = time + 0.6
        }
        if (time < c.holdUntil) claimed.add(request.id)
      }
      const id = d.load || d.arrival > now ? d.id : request?.id
      if (id === undefined || (!d.load && d.until <= now)) continue
      const from = source(id),
        to = i
      const target = d.load ? i : from
      if (c.target !== target) {
        c.target = target
        c.h = worker(sitesAt(target)[d.load ? 1 : 0])
        c.h.x += d.load ? 1 : -1
      }
      let h = c.h
      const point = sitesAt(target)[d.load ? 1 : 0]
      const remaining = Math.max(0, d.arrival - time)
      if (remaining > 0) {
        c.traveling = true
        const u = 1 - Math.min(1, remaining / journey(i, id))
        const start = d.load ? from : to
        const a = sitesAt(start)[d.load ? 0 : 1]
        if (c.pathKey !== d.arrival) {
          c.path = itinerary(start, target, a, point, second ? 0.39 : -0.39)
          c.pathKey = d.arrival
        }
        const q = c.path(u),
          delta = offset(s.active, start)
        h.x = q.x + delta.x
        h.z = q.z + delta.z
        h.angle = q.angle
        h.walk = 1
        h.phase += dt * 12
      } else {
        if (c.traveling) {
          c.traveling = false
          h = c.h = worker(point)
        }
        if (
          walkWorker(
            h,
            dt,
            3,
            point,
            target === s.active ? player : null,
            penObstacles(target, fields[target]),
          ) &&
          time >= d.arrival + 0.55
        ) {
          if (d.load && depot.stock[id] < limit(depot)) send(h, i, second ? 16 : 7)
          else if (request && !waiting) send(h, i, second ? 15 : 6, id)
        }
      }
      c.traveling = remaining > 0
      // Travel poses already use the camera zone. At the depot, simulation
      // stays local to the target, but the beaver must still be visible next door.
      if (c.traveling) b.animate(t, h)
      else {
        const delta = offset(s.active, target)
        b.animate(t, { ...h, x: h.x + delta.x, z: h.z + delta.z })
      }
      goodsById.forEach((o, j) => (o.position.y = d.load && imports(i)[j] === id ? 0.9 : -60))
    }
    grainShift(grain, s, dt, player, send)
  }
  return { tick, grain }
}
