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
const $ = (id) => document.getElementById(id)
const seconds = () => Math.floor(Date.now() / 1000)
export function production({ account, player, walk, stop, changed }) {
  const i = account.state.active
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
  function stock() {
    return s.stock.flatMap((n, id) => (n ? [[id, n]] : []))
  }
  function draw() {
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
      upgrades[i].forEach(([label, max, price], arg) => {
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
    if (busy) return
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
  next.onclick = () => start(jobsFor(i, s, seconds(), stall).next)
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
  async function submit(job) {
    busy = true
    going = null
    for (const id of ['mode-button', 'gear', 'wallet', 'work-shop', 'work-list', 'work-order'])
      $(id).disabled = true
    draw()
    const state = await account.work({ op: job.op, arg: job.arg, x: player.x, z: player.z, at: Date.now() })
    if (!state) return
    const prior = s
    s = state
    busy = false
    for (const id of ['mode-button', 'gear', 'wallet', 'work-shop', 'work-list', 'work-order'])
      $(id).disabled = false
    changed(prior, state, job)
    draw()
  }
  draw()
  return {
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
    tick() {
      const t = seconds()
      if (t !== last) {
        last = t
        draw()
      }
      if (going) {
        const [x, z] = stops[going.loc]
        if (Math.hypot(player.x - x, player.z - z) < 0.32) void submit(going)
      } else if (!busy && i === 8 && crewReady(s, t)) void submit({ op: 9, arg: 0 })
    },
  }
}
