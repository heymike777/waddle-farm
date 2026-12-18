import {
  bins,
  couriers,
  imports,
  limit,
  quote,
  hireOp,
  cartLimits,
  storageLimits,
  sitesAt,
  source,
  cargo,
  journey,
} from './supply.js'
import { itinerary, offset } from './roads.js'
import { icons } from './chapter.js'
import { beaver, workCap } from './beaver.js'
import { goods } from './chapter-art.js'
import { group, box, ball, cyl, shade, PI } from './toys.js'
import { walkWorker } from './worker-motion.js'
import { penObstacles } from './pen-fences.js'
import { nearSite } from './work-sites.js'
import { grainShift, worker } from './depot-workers.js'
const symbols = [...icons, '🥔']
const pads = (i) => sitesAt(i).slice(0, couriers.includes(i) ? 6 : 4)
const gold = 0xffbb49,
  wood = 0x9e4d22
function crate(g, x, y, z) {
  box(g, wood, x, y, z, 0.77, 0.53, 0.64, 0.06)
  for (let j = 0; j < 3; j++)
    box(g, j === 1 ? 0xe58131 : gold, x, y - 0.16 + j * 0.16, z + 0.32, 0.78, 0.139, 0.058)
  for (const side of [-1, 1]) box(g, 0xb85719, x + 0.32 * side, y, z + 0.36, 0.09, 0.55, 0.055)
}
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
  const shed = group(world, i === 0 ? -7.22 : 5.12, 0, i === 0 ? 3.45 : couriers.includes(i) ? -7.25 : -5.15)
  if (!i) shed.rotation.y = PI / 2
  shade(shed, 0, 0, 3.8, 2.1)
  box(shed, wood, 0, 0.62, 0, 2.56, 1.24, 1.15, 0.095)
  box(shed, 0x653422, 0, 0.64, 0.6, 2.08, 1.15, 0.11)
  for (let k = -1; k <= 1; k++) crate(shed, k * 0.78, 0.35, 0.72)
  crate(shed, -0.45, 0.88, 0.67)
  crate(shed, 0.38, 0.88, 0.67)
  for (let k = -4; k <= 4; k++) {
    const c = k % 2 ? 0x138c88 : 0x1dafa3
    box(shed, c, k * 0.337, 1.6, 0, 0.364, 0.26, 1.87, 0.08).rotation.x = 0.29
    ball(shed, c, k * 0.337, 1.3, 0.87, 0.354, 0.38, 0.32)
  }
  for (const [j, p] of points.entries()) {
    const pad = group(world, p.x, 0, p.z)
    shade(pad, 0, 0, 1.9, 1.68)
    box(pad, wood, 0, 0.031, 0, 1.46, 0.154, 1.35, 0.075)
    box(pad, 0xffdb82, 0, 0.11, 0, 1.44, 0.095, 1.33, 0.047)
    box(
      pad,
      [0x09a49c, 0x348bce, 0xf78828, 0x8e61cd, 0x8ac329, 0xee8d26][j],
      0,
      0.16,
      0,
      1.32,
      0.08,
      1.21,
      0.04,
    )
    if (j === 4) workCap(group(pad, 0, 0.54, 0))
    else if (j === 5) wagon(pad).scale.setScalar(0.78)
    else if (j === 2) crate(pad, 0, 0.51, 0)
    else if (j === 3) box(pad, 0xffed91, 0, 0.49, 0, 0.4, 0.4, 0.4).rotation.z = 0.785
    else
      for (const s of [-1, 1])
        box(pad, 0xffffff, 0.16 * s, 0.22, 0, 0.14, 0.05, 0.53).rotation.y = (j ? 1 : -1) * s * 0.79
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
export function depotSigns(aim) {
  const signs = Array.from({ length: 7 }, (_, j) => {
    const el = document.createElement('span')
    el.className = 'site-tag logistics'
    el.dataset.depot = j
    el.hidden = true
    document.body.append(el)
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
      const names = [
        '↓ Store',
        '↑ Take',
        price(2) ? 'Storage\n' + storageLimits[d.level + 1] + ' · ' + price(2) + ' 🪙' : 'Max storage',
        ['Send surplus', 'Keep 10', 'Keep all'][d.policy],
        price(4)
          ? (shifts.length ? 'Transporter +1' : 'Transporter') + '\n10m · ' + price(4) + ' 🪙'
          : 'On shift · 2/2',
        price(5) ? 'Carts ×' + cartLimits[d.cart + 1] + '\n' + price(5) + ' 🪙' : 'Max carts',
      ]
      const contents = bins[i].map((id) => symbols[id] + d.stock[id]).join(' ')
      const line = [d, d.second]
        .map((c, k) => {
          if (!c || !(c.until > t || c.load)) return ''
          const label = c.until > t ? clock(c) : 'Last trip'
          return '\nCart ' + (k + 1) + ' · ' + label + (c.load ? ' → ' + symbols[c.id] + c.load : '')
        })
        .join('')
      signs.forEach((el, j) => {
        el.textContent = j === 6 ? 'Depot · ' + limit(d) + ' each\n' + contents + line : names[j]
        el.classList.toggle('cost', !!price(j))
      })
    }
    for (const [j, el] of signs.entries()) {
      const top = j === 6
      const point = top
        ? { x: i ? 5.12 : -7.22, z: i ? (couriers.includes(i) ? -7.25 : -5.15) : 3.45 }
        : current[j]
      el.hidden = !point || (!top && far)
      if (el.hidden) continue
      const { x, y } = screen(point, top ? 2.08 : -0.23)
      const head = screen(player, 2.38)
      const feet = screen(player, 0.04)
      const covered =
        Math.abs(x - head.x) < el.offsetWidth / 2 + (feet.y - head.y) * 0.35 &&
        y < head.y + (feet.y - head.y) * 0.94 &&
        y > head.y - el.offsetHeight * 0.6
      el.style.opacity = covered ? 0 : 1
      el.hidden = x < 0 || x > innerWidth || y < 85 || y > innerHeight - 12
      if (!el.hidden) el.style.transform = 'translate(-50%,-50%) translate(' + x + 'px,' + y + 'px)'
    }
  }
  function hit(e, x, z) {
    const k = signs.findIndex((el) => {
      if (el.hidden || el.style.opacity === '0') return false
      const r = el.getBoundingClientRect()
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    })
    const p = k === 6 ? current[1] : k >= 0 ? current[k] : current.find((q) => nearSite({ x, z }, q, 650))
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
  function tick(s, dt, t, player, send) {
    const now = Math.floor(Date.now() / 1000)
    const fields = s.fields
    for (const c of carts) {
      const { b, i, second, goodsById } = c,
        depot = fields[i].depot,
        d = second ? depot.second : depot
      b.base.position.y = -60
      if (!d) continue
      const request = cargo(fields, i, now, second)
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
      const h = c.h
      const point = sitesAt(target)[d.load ? 1 : 0]
      const remaining = Math.max(0, d.arrival - Date.now() / 1000)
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
        if (Math.abs(h.x) > 14) continue
      } else {
        if (c.traveling) {
          c.traveling = false
          c.h = worker(point)
          continue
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
          Date.now() / 1000 >= d.arrival + 0.55
        ) {
          if (d.load && depot.stock[id] < limit(depot)) send(h, i, second ? 16 : 7)
          else if (request) send(h, i, second ? 15 : 6, id)
        }
        if (s.active !== target) continue
      }
      c.traveling = remaining > 0
      b.animate(t, h)
      goodsById.forEach((o, j) => (o.position.y = d.load && imports(i)[j] === id ? 0.9 : -60))
    }
    grainShift(grain, s, dt, player, send)
  }
  return { tick, grain }
}
