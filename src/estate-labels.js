import { production } from './production.js'
import { depotSigns } from './depot.js'
import { pads, padPrice } from './estate.js'
import { shiftLabel } from './economy.js'
import { feeder, basket, eggOrder, eggLabel } from './coop.js'
import { icons, orderFor } from './chapter.js'

export function stallOrder(i, s, line, clock, atFestival = false) {
  if ((i === 5 || i === 9) && line.bubble(clock) !== line.front()) return '✓'
  const special = i === 9 && s.stalls[0] % 10 === 9
  const label = ([id, n]) => icons[id] + ' ' + (atFestival && s.stock[id] < n ? s.stock[id] + '/' : '') + n
  return (special ? '★ ' : '') + orderFor(i, s).map(label).join('  ')
}

// Signs in sight across a boundary have no tap targets or gameplay callbacks.
// Keep them behind the HUD, and never write to the current farm's controls.
export function estateLabels(i, account) {
  const root = document.createElement('div')
  root.className = 'estate-labels'
  root.inert = true
  root.setAttribute('aria-hidden', 'true')
  document.getElementById('game').after(root)
  const player = { x: 0, z: 0 }
  const elements = {}
  const pen = i === 2 || i === 3
  const depot = account.state.fields[i].depot && depotSigns(null, root)
  let project, hire
  if (i >= 2) {
    for (const id of ['site-tags', 'work-stock', 'pen-rate', 'trough-label', 'basket-label']) {
      const el = document.createElement('div')
      el.className = id
      elements[id] = el
      if (id === 'site-tags' || (pen && id.endsWith('-label'))) root.append(el)
    }
    project = production({ account, player, preview: { zone: i, elements } })
  } else {
    hire = document.createElement('div')
    hire.className = 'pad-price'
    hire.innerHTML = '<span></span><i></i>'
    root.append(hire)
  }
  const order = document.getElementById('order').cloneNode(true)
  order.querySelector('defs').remove()
  for (const el of [order, ...order.querySelectorAll('[id]')]) el.removeAttribute('id')
  order.removeAttribute('style')
  order.hidden = false
  order.className = 'near-order ' + (['', 'potatoes', 'eggs', 'wool'][i] ?? 'goods')
  if (i !== 2) order.querySelector('.order-egg').remove()
  if (i >= 2) order.querySelector('svg').remove()
  root.append(order)
  const need = order.querySelector('b')
  function place(el, { x, y }) {
    el.style.left = x + 'px'
    el.style.top = y + 'px'
  }
  function draw(zone, clock, x, z, screen, scale, opacity) {
    if (root.hidden) root.hidden = false
    root.style.opacity = opacity
    player.x = x
    player.z = z
    const state = account.state
    const s = state.fields[i]
    if (depot)
      depot.project({ active: i, fields: state.fields, depot: s.depot, rev: state.rev }, player, screen)
    if (pen) {
      place(elements['trough-label'], screen(feeder, 1.38))
      place(elements['basket-label'], screen({ x: basket.x, z: basket.z + 0.62 }, 0))
    }
    if (project) project(screen, scale)
    if (hire) {
      const cost = padPrice(s, 1, i)
      hire.hidden = !cost
      if (cost) {
        const text = 'Hire ' + shiftLabel + ' · ' + cost
        if (hire.firstChild.textContent !== text) hire.firstChild.textContent = text
        hire.classList.toggle('ready', state.coins >= cost)
        const p = screen(pads[1], 1.16)
        place(hire, { x: p.x, y: p.y - hire.offsetHeight })
      }
    }
    const { line, shoppers } = zone
    const customer = line.bubble(clock)
    const buyer = shoppers[customer.id].base.position
    const p = screen({ x: buyer.x - 0.129, z: buyer.z - 0.394 }, pen || i === 7 ? 2.12 : 2.51)
    place(order, p)
    const departing = customer !== line.front()
    const label =
      i < 2
        ? departing
          ? '✓'
          : line.remaining
        : i === 2
          ? eggLabel(line, clock)
          : i === 3
            ? eggOrder(s) + 1 - s.delivered[0]
            : stallOrder(i, s, line, clock)
    if (need.textContent !== String(label)) need.textContent = label
  }
  return { root, draw }
}
