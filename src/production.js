import {
  farms,
  hints,
  jobsFor,
  upgrades,
  icons,
  labels,
  stops,
  markets,
  festivalStalls,
  crewReady,
  sites,
} from './chapter.js'
import { contact, penAt, basket, feeder, nests } from './coop.js'
import { plotAt, sale } from './rules.js'
const $ = (id) => document.getElementById(id)
const seconds = () => Math.floor(Date.now() / 1000)
export function production({ account, player, walk, stop, changed }) {
  const i = account.state.active
  const pen = i === 2 || i === 3
  const sheep = i === 3
  const text = (items) =>
    items.map(([id, n]) => (i === 3 && id === 0 ? '🌿' : icons[id]) + ' ' + n).join('  ')
  const menu = $('work-menu'),
    work = $('work'),
    next = $('work-next'),
    orders = $('work-order'),
    panel = $('work-items')
  let stall = 0,
    s = account.state,
    going,
    busy = false,
    last = '',
    upgrading = false
  work.hidden = false
  document.body.classList.add('producing')
  if (pen) {
    document.body.classList.add('pen', sheep ? 'pasture' : 'coop')
    $('work-shop').textContent = 'Staff & upgrades'
    $('work-shop').setAttribute('aria-label', 'Staff & upgrades')
    $('work-close').setAttribute('aria-label', 'Close upgrades')
    $('trough-label').hidden = $('basket-label').hidden = false
  }
  function stock() {
    return s.stock.flatMap((n, id) => (n ? [[id, n]] : []))
  }
  function draw() {
    if (pen) {
      const { feed, eggs, stored, next, room } = penAt(s, seconds(), i)
      $('basket-label').textContent = icons[i] + ' ' + stored + (stored ? ' · Collect' : '')
      $('basket-label').classList.toggle('basket-empty', !stored)
      $('trough-label').textContent =
        (sheep ? '🌿 ' : '🌾 ') +
        feed +
        (next ? ' · ' + Math.max(0, next - seconds()) + 's' : room ? ' · Feed' : ' · Basket full')
      $('work-stock').textContent =
        text(stock()) ||
        (stored
          ? 'Collect from the basket'
          : eggs
            ? 'Walk over eggs'
            : next
              ? sheep
                ? 'Sheep are grazing'
                : 'Hens are laying'
              : sheep
                ? 'Walk through grass'
                : 'Walk through wheat')
      if (menu.open) fill()
      return
    }
    const { order, next: step } = jobsFor(i, s, seconds(), stall)
    const vip = i === 9 && s.stalls[stall] % 10 === 9
    orders.textContent = (i === 9 ? (vip ? '★ ' : '') + markets[stall] + ' › ' : 'Order  ') + text(order)
    orders.setAttribute(
      'aria-label',
      (i === 9 ? markets[stall] : 'Order') + ' · ' + order.map(([id, n]) => n + ' ' + labels[id]).join(', '),
    )
    next.textContent = busy
      ? 'Saving…'
      : going
        ? 'Walking…'
        : step.icon + ' ' + step.verb + (step.wait ? ' · ' + step.wait + 's' : '')
    next.disabled = busy || !!going || step.disabled
    $('work-stock').textContent = stock().length ? text(stock().slice(0, 4)) : 'Empty bag'
    if (menu.open) fill()
  }
  function row(label, detail, disabled, fn) {
    const b = document.createElement('button')
    const small = document.createElement('span')
    small.textContent = detail
    b.append(label, small)
    b.disabled = disabled
    b.onclick = fn
    panel.append(b)
    return b
  }
  function fill() {
    const top = panel.scrollTop
    const focus = [...panel.children].indexOf(document.activeElement)
    panel.replaceChildren()
    $('work-title').textContent = farms[i]
    $('work-hint').textContent = hints[i]
    $('work-bag').textContent = 'Stock · ' + (text(stock()) || 'Empty')
    for (const [j, id] of ['tasks', 'upgrades'].entries())
      $(id).setAttribute('aria-pressed', String(upgrading === !!j))
    if (upgrading) {
      $('work-bag').textContent = s.coins + ' coins' + (i === 7 ? ' · ✿ speeds up honey' : '')
      if (pen) {
        $('work-hint').textContent =
          'Hire once per zone. Each helper keeps working while you explore the farm.'
        for (const [role, icon] of [sheep ? '🌿' : '🌾', icons[i]].entries()) {
          const arg = i + role
          const [name, , price] = upgrades[i][arg]
          const hired = s.upgrades[arg]
          const b = row('', hired ? '✓ Hired' : price + ' coins', hired || s.coins < price, () =>
            start({ op: 8, arg }),
          )
          b.className = 'pen-hire' + (hired ? ' hired' : '')
          const badge = document.createElement('i')
          badge.textContent = icon
          const title = document.createElement('strong')
          title.textContent = hired ? name : (role && !sheep ? 'Hire an ' : 'Hire a ') + name.toLowerCase()
          const detail = document.createElement('small')
          detail.textContent = role
            ? sheep
              ? 'Collects and sells wool'
              : 'Collects and sells eggs'
            : sheep
              ? 'Cuts grass and feeds sheep'
              : 'Picks wheat and feeds hens'
          title.append(detail)
          b.prepend(badge, title)
        }
      }
      upgrades[i].forEach(([label, max, price], arg) => {
        if (pen && arg >= i) return
        const level = s.upgrades[arg]
        if (i === 8 && level) {
          row(label, s.flags & (1 << arg) ? 'Working · Pause' : 'Paused · Resume', false, () =>
            start({ op: 10, arg }),
          )
        } else if (i === 7 && level) {
          const free = s.upgrades.indexOf(0)
          row(label, free < 0 ? 'Built' : 'Move to ' + sites[free], free < 0, () => start({ op: 11, arg }))
        } else
          row(
            label + (max > 1 ? '  ' + level + '/' + max : ''),
            level >= max ? 'Complete' : price + ' coins',
            level >= max || s.coins < price,
            () => start({ op: 8, arg }),
          )
      })
    } else {
      if (i === 9)
        markets.forEach((name, k) => {
          const vip = s.stalls[k] % 10 === 9
          row(
            (k === stall ? '✓ ' : '') + name + ' · ' + s.stalls[k],
            (vip ? '★ ' : '') + text(jobsFor(i, s, seconds(), k).order),
            false,
            () => {
              stall = k
              draw()
            },
          )
        })
      for (const job of jobsFor(i, s, seconds(), stall).list) {
        const cost = text(job.inputs)
        const reward = job.amount ? '+' + job.amount + ' ' + job.icon : ''
        const detail = job.full
          ? 'Stock full'
          : job.wait
            ? job.wait + 's'
            : cost && reward
              ? cost + ' → ' + reward
              : cost || reward
        row(job.icon + ' ' + job.verb, detail, job.disabled, () => start(job))
      }
    }
    panel.children[focus]?.focus({ preventScroll: true })
    panel.scrollTop = top
  }
  function open(upgrade) {
    if (busy || (pen && !upgrade)) return
    stop()
    upgrading = upgrade
    if (!menu.open) menu.showModal()
    draw()
    panel.scrollTop = 0
  }
  $('tasks').onclick = () => open(false)
  $('upgrades').onclick = () => open(true)
  $('work-close').onclick = () => menu.close()
  $('work-list').onclick = () => open(false)
  $('work-shop').onclick = () => open(true)
  if (!pen) next.onclick = () => start(jobsFor(i, s, seconds(), stall).next)
  orders.onclick = () => {
    if (i === 9) {
      stall = (stall + 1) % 4
      draw()
    } else open(false)
  }
  function start(job) {
    if (busy || job.disabled) return
    stop()
    if (menu.open) menu.close()
    if (job.loc === undefined) return void submit(job)
    going = job
    walk(...stops[job.loc])
    draw()
  }
  async function submit(job, point = player, at = Date.now()) {
    busy = true
    going = null
    for (const id of ['mode-button', 'gear', 'wallet', 'work-shop', 'work-list', 'work-order'])
      $(id).disabled = true
    draw()
    const state = await account.work({ op: job.op, arg: job.arg, zone: job.zone, x: point.x, z: point.z, at })
    if (!state) return
    const prior = s
    s = state
    busy = false
    for (const id of ['mode-button', 'gear', 'wallet', 'work-shop', 'work-list', 'work-order'])
      $(id).disabled = false
    if (pen && state.sales > prior.sales) saleAt = Date.now() + 1460
    changed(prior, state, job)
    draw()
  }
  // Keep the path while a rollup confirmation is in flight. Re-evaluate each
  // contact against the confirmed bag so a fast walk never collects the same goods twice.
  const path = []
  let saleAt = 0
  function checkGround(settlingHand) {
    const at = Date.now()
    const last = path.at(-1)
    if (!last || Math.hypot(last.x - player.x, last.z - player.z) > 0.18)
      path.push({ x: player.x, z: player.z, at })
    if (busy || settlingHand) return
    while (path.length) {
      const p = path.shift()
      if (at - p.at > 15000) continue
      const job = contact(s, p, Math.floor(p.at / 1000), i)
      if (job && (job.op !== 7 || p.at >= saleAt)) {
        void submit(job, p, p.at)
        return
      }
    }
  }
  function penTap(x, z, market) {
    let point
    if (market) point = sale
    else if (Math.hypot(x - feeder.x, z - feeder.z + 0.38) < 1.02)
      point = { x: feeder.x + 0.82, z: feeder.z + 0.1 }
    else if (Math.hypot(x - basket.x, z - basket.z + 0.42) < 1.07)
      point = { x: basket.x + 1.53, z: basket.z + (player.z > basket.z ? 0.29 : -0.29) }
    else if (z < -3.2) {
      const { cut } = penAt(s, seconds(), i)
      const d = (p) => Math.hypot(x - p.x, z - p.z + 1)
      point = Array.from({ length: 20 }, (_, k) => plotAt(k))
        .filter((p, k) => !(cut & (1 << k)) && d(p) < 1.65)
        .sort((a, b) => d(a) - d(b))[0]
    } else if (!sheep) point = nests.find((p) => Math.hypot(x - p.x, z - p.z + 0.32) < 0.66)
    if (!point) return false
    walk(point.x, point.z)
    return true
  }
  draw()
  return {
    canTend(action) {
      return !busy && (action.op !== 17 || action.at >= saleAt)
    },
    tend(action) {
      return submit(action, action, action.at)
    },
    get busy() {
      return busy
    },
    get paused() {
      return menu.open
    },
    refreshMenu() {
      const t = seconds()
      if (menu.open && !upgrading && last !== t && s.ready.some((end) => end >= last)) {
        last = t
        draw()
      }
    },
    cancel() {
      if (going) {
        going = null
        draw()
      }
    },
    tap(x, z, hitOrder) {
      if (pen) return penTap(x, z, hitOrder)
      if (busy) return false
      if (i === 9) {
        const counter = festivalStalls.findIndex(([sx, sz]) => Math.hypot(sx - x, sz - z - 0.95) < 1.05)
        if (counter >= 0 || hitOrder) {
          stall = counter + 1
          draw()
          const delivery = jobsFor(i, s, seconds(), stall).list.at(-1)
          if (!delivery.disabled) start(delivery)
          return true
        }
      }
      const { list, next: step } = jobsFor(i, s, seconds(), stall)
      const job = [step, ...list].find((action) => {
        const [sx, sz] = stops[action.loc]
        return hitOrder ? action.op === 7 : Math.hypot(sx - x, sz - z - 0.72) < 1.17
      })
      if (!job) return false
      if (job.disabled) open(false)
      else start(job)
      return true
    },
    syncBalance() {
      s = account.state
      draw()
    },
    tick(settlingHand) {
      const t = seconds()
      if (t !== last) {
        last = t
        draw()
      }
      if (pen) return checkGround(settlingHand)
      if (settlingHand) return
      if (going) {
        const [x, z] = stops[going.loc]
        if (Math.hypot(player.x - x, player.z - z) < 0.32) void submit(going)
      } else if (!busy && i === 8 && crewReady(s, t)) void submit({ op: 9, arg: 0 })
    },
  }
}
