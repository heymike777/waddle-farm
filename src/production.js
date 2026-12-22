import { capacity } from './backpack.js'
import { dairy } from './mixed-pen.js'
import { isHire, onShift, timeLeft, shiftLabel } from './economy.js'
import {
  worldJobs,
  ovenMenu,
  jobPoint,
  atJob,
  prime,
  upgradeOffer,
  storagePad,
  icons,
  labels,
  markets,
  openPad,
  sites,
  festivalStalls,
} from './chapter.js'
import {
  contact,
  penAt,
  basket,
  feeder,
  nests,
  penPlots,
  flockSize,
  hasBasket,
  nestCount,
  storageLevel,
  woolCapacity,
} from './coop.js'
import { improvement } from './improvements.js'
import { chooseRecipe } from './oven-menu.js'
import { bakeArg, bakeLimit, ovenBatch, ovenSlots } from './baking.js'
import { sale } from './rules.js'
import {
  buildSites,
  buildIcons,
  station,
  nearSite,
  plots,
  plotEnd,
  cropAt,
  gather,
  dairyCow,
  secondCow,
} from './work-sites.js'
const seconds = () => Math.floor(Date.now() / 1000)

export function production({
  account,
  player,
  walk,
  destination,
  changed,
  upgradeNotice,
  counterReady,
  stopAtOven,
  preview,
}) {
  const $ = (id) => (preview ? preview.elements[id] : document.getElementById(id))
  const i = preview?.zone ?? account.state.active
  const snapshot = () =>
    preview ? { ...account.state.fields[i], coins: account.state.coins, active: i } : account.state
  const pen = i === 2 || i === 3,
    sheep = i === 3
  const text = (items) => items.map(([id, n]) => (sheep && id === 0 ? '🌿' : icons[id]) + ' ' + n).join('  ')
  const padAt = () => buildSites[i].findIndex((q) => nearSite(player, q, 600))
  let s = snapshot(),
    busy = false,
    last = 0,
    saleAt = 0,
    hold = 0,
    latched = padAt(),
    intent = -1
  const path = []
  const ovenPoint = station(6, 4)
  const nearOven = (p = player) => nearSite(p, ovenPoint, 760)
  let ovenLatched = i === 6 && nearOven()
  function walkToOven() {
    ovenLatched = false
    walk(ovenPoint.x, ovenPoint.z)
  }
  function openOven(waiting, crossing) {
    if (!nearOven()) ovenLatched = false
    else if (s.jobs[3] && (!s.jobs[0] || ovenBatch(s, seconds())?.pickup)) ovenLatched = true
    else if (!ovenLatched && !busy && !waiting && !crossing && (!destination() || nearOven(destination()))) {
      ovenLatched = true
      path.length = 0
      stopAtOven()
      chooseRecipe(s, async (recipe, quantity) => {
        // Recheck the contact and inventory when the player confirms.
        const current = account.state
        if (busy || !nearOven() || current.active !== 6) return
        const batch = ovenBatch(current, seconds())
        if (current.jobs[3] && (!batch || batch.entries.length >= ovenSlots)) return
        const job = ovenMenu(current, seconds()).choices[recipe]
        if (!job || job.disabled || quantity > bakeLimit(current, job)) return
        await submit({ ...job, arg: bakeArg(recipe, quantity) })
        if (!busy) return s
      })
      return true
    }
    return false
  }
  const canSell = (at, stall) => at >= saleAt && (stall !== 0 || counterReady())
  let available = []
  const tags = $('site-tags')
  const markers = []
  function sign(point, type, id) {
    const el = document.createElement('span')
    el.className = 'site-tag ' + type
    if (!preview) el.dataset.site = id
    tags.append(el)
    const marker = { point, el, id }
    markers.push(marker)
    return el
  }
  const prices = buildSites[i].map((p, j) => {
    const el = sign(p, 'build', 'pad-' + j)
    el.innerHTML = '<strong></strong><span></span>'
    return el
  })
  function labelHit(e) {
    return markers.find(({ el }) => {
      if (el.hidden || el.style.opacity === '0') return false
      const r = el.getBoundingClientRect()
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    })
  }
  // Offset the flag to the side of the new rows so a full stack cannot hide it.
  const pasture = sheep ? sign({ x: -6.04, z: -3.32 }, 'station pasture-flag', 'grass') : null
  let grassTarget
  const badges = new Map()
  const millPoint = { ...station(4, 2) }
  if (!preview) {
    $('work').hidden = false
    document.body.classList.add('producing')
    if (pen) document.body.classList.add('pen', sheep ? 'pasture' : 'coop')
  }
  if (pen) $('trough-label').hidden = $('basket-label').hidden = false
  const pickupOpen = () => sheep || hasBasket(s, i)
  function draw() {
    last = seconds()
    const limit = capacity(s)
    prices.forEach((el, j) => {
      const [label, max, cost] = upgradeOffer(i, j, s)
      const rental = isHire(i, j)
      const owned = rental ? onShift(s, j, last) : s.upgrades[j] >= max
      const hive = i === 7 && !rental
      el.hidden = !openPad(i, j) || (owned && !rental && !(hive && s.upgrades.slice(0, 6).includes(0)))
      if (el.hidden) return
      const title = hive
        ? sites[j] + (prime.includes(j) ? ' ✿' : '')
        : label.replace('Build second mill', 'Second mill').replace('Expand dairy barn', 'Dairy barn')

      el.firstChild.textContent = hive
        ? prime.includes(j)
          ? '✿ Hive'
          : 'Hive'
        : (storagePad(i, j) && s.upgrades[j] ? '🧺' : buildIcons[i][j]) + ' ' + title
      el.lastChild.textContent = rental
        ? owned
          ? timeLeft(s, j, last) + (i === 8 ? (s.flags & (1 << j) ? ' · Ⅱ' : ' · ▶') : '')
          : shiftLabel + ' · ' + cost
        : owned
          ? 'Move hive'
          : (max > 1 ? s.upgrades[j] + '/' + max + ' · ' : '') + cost
      el.classList.toggle('owned', owned)
      el.classList.toggle('ready', !owned && s.coins >= cost)
      el.setAttribute(
        'aria-label',
        owned
          ? title +
              ' · ' +
              el.lastChild.textContent +
              (i === 8 ? ' · ' + (s.flags & (1 << j) ? 'Pause work' : 'Resume work') : '')
          : label + (rental ? ' · ' + shiftLabel : '') + ' · ' + cost + ' coins',
      )
    })
    if (pen) {
      const { feed, eggs, stored, next, room, delay, cut, full } = penAt(s, last, i)
      if (pasture) {
        const extra = penPlots(s, i).slice(20)
        const ready = extra.filter((_, n) => !(cut & (1 << (20 + n))))
        grassTarget = ready[0] ?? extra[0]
        pasture.hidden = !grassTarget
        pasture.classList.toggle('done', !!ready.length)
        pasture.textContent = '🌿 ' + ready.length + '/' + extra.length
        pasture.setAttribute('aria-label', ready.length + ' of ' + extra.length + ' extra grass plots ready')
      }
      $('basket-label').hidden = !pickupOpen()
      const shelf = sheep && !hasBasket(s, i)
      $('basket-label').textContent =
        icons[i] +
        ' ' +
        stored +
        (shelf ? '/' + woolCapacity[storageLevel(s, i)] : '') +
        (stored ? (s.stock[i] >= limit ? ' · ' + icons[i] + ' full' : ' · Collect') : '')
      $('basket-label').classList.toggle('basket-empty', !stored)
      $('trough-label').textContent =
        (sheep ? '🌿 ' : '🌾 ') +
        feed +
        (full
          ? sheep
            ? ' · Collect wool'
            : ' · Collect eggs'
          : next
            ? ' · ' + Math.max(0, next - last) + 's'
            : room
              ? ' · Feed'
              : ' · Trough full')
      const stats = $('pen-rate')
      stats.hidden = !s.upgrades.slice(0, i).some(Boolean)
      stats.textContent =
        (sheep ? '🐑 ' : '🐔 ') + flockSize(s, i) + ' · ' + (sheep ? '🧶 ' : '🥚 ') + delay + 's'
      $('work-stock').textContent =
        room && (s.stock[0] || (!sheep && s.stock[1]))
          ? sheep
            ? 'Take grass to the trough'
            : 'Take feed to the trough'
          : s.stock[i]
            ? sheep
              ? 'Take wool to the stall'
              : 'Take eggs to the stall'
            : stored
              ? shelf
                ? 'Collect wool from the shelf'
                : 'Collect from the basket'
              : eggs
                ? 'Walk over eggs'
                : next
                  ? sheep
                    ? 'Sheep are grazing'
                    : 'Hens are laying'
                  : sheep
                    ? 'Walk through grass'
                    : 'Bring wheat from Wheat Fields'
      return
    }
    $('work-stock').textContent =
      i === 7
        ? s.stock[10] && !s.stock[11]
          ? 'Bring apples to the hive'
          : s.stock[11]
            ? 'Take honey to the stall'
            : 'Walk to an apple tree'
        : i === 9
          ? 'Deliver to the matching stall'
          : i === 5
            ? 'Bring wheat and carrots to the cows'
            : i === 4
              ? 'Bring wheat from Wheat Fields'
              : 'Walk through wheat'
    for (const el of badges.values()) el.hidden = true
    available = worldJobs(i, s, last)
    for (const job of available) {
      const { op, arg, slot, wait, product, inputs, amount } = job
      if ((op === 7 && !arg) || op === 12) continue
      const id = op === 7 ? 'stall-' + arg : 'station-' + op
      if (!badges.has(id)) {
        const point = op === 3 ? dairyCow : job.mill ? millPoint : jobPoint(i, s, job, last)
        const el = sign(point, op === 7 ? 'buyer' : 'station', id)
        badges.set(id, el)
      }
      const el = badges.get(id)
      el.hidden = false
      if (job.choices) {
        el.classList.remove('running', 'done')
        el.textContent = '🔥 Oven\nChoose a recipe ›'
        el.setAttribute('aria-label', 'Oven · Choose a recipe')
        continue
      }
      if (job.batch) {
        const { ready, remaining, next, entries } = job.batch
        const status = job.full ? 'Bag full' : next ? 'Next in ' + next + 's' : 'Collect × ' + amount
        const queue =
          entries.length > 1 ? entries.map((e) => icons[e.product] + e.quantity).join(' → ') : labels[product]
        el.textContent =
          queue +
          '\n' +
          (ready ? ready + '/' + remaining + ' ready · ' : '') +
          status +
          (entries.length < ovenSlots && !amount ? ' · Add ›' : '')
        el.classList.toggle('done', !!amount)
        el.classList.toggle('running', !amount && !!next)
        el.setAttribute('aria-label', el.textContent)
        continue
      }
      if (job.mill) {
        const { ready, pickup, batch, queue, load, wait } = job.mill
        const [wheat, , , , flour] = s.stock
        Object.assign(millPoint, s.upgrades[0] ? buildSites[4][0] : station(i, 2))
        const action = pickup
          ? 'Collect flour × ' + pickup
          : load
            ? 'Unload ' + load * 3 + ' wheat'
            : batch
              ? 'Milling flour'
              : job.full
                ? 'Sell flour'
                : 'Flour mill'
        const detail = batch
          ? (batch + queue) * 3 + ' wheat · ' + wait + 's'
          : ready && load
            ? 'Unload ' + load * 3 + ' wheat'
            : '3 wheat → 1 flour'
        el.classList.add('mill')
        el.classList.toggle('done', !!pickup)
        el.classList.toggle('running', !!batch)
        el.textContent = action + '\n' + detail
        el.setAttribute('aria-label', 'Mill · ' + action + ' · ' + detail)
        $('work-stock').textContent = flour
          ? 'Flour × ' + flour + '/' + limit + ' → Purple stall'
          : load
            ? 'Wheat × ' + wheat + '/' + limit + ' → Mill'
            : ready
              ? 'Pick up flour at the mill'
              : batch
                ? 'Next flour in ' + wait + 's'
                : wheat
                  ? 'Wheat ' + wheat + '/' + limit + ' · Need 3'
                  : 'Bring wheat from Wheat Fields'
        continue
      }
      const queued = slot && s.jobs[slot - 1]
      el.classList.toggle('done', !!queued && !wait)
      el.classList.toggle('running', !!wait)
      el.textContent =
        op === 7
          ? (s.stalls[arg] % 10 === 9 ? '★ ' : '') + text(inputs)
          : job.full
            ? icons[product] + ' full'
            : queued
              ? icons[product] + ' ' + amount + (wait ? ' · ' + wait + 's' : ' ✓')
              : (inputs.length ? text(inputs) + ' → ' : '') + icons[product] + ' ' + amount
      if (op === 2 || op === 4) {
        const name = labels[product]
        const stationName = op === 2 ? 'Mill' : 'Oven'
        el.textContent = queued
          ? wait
            ? name + ' · ' + wait + 's'
            : 'Collect ' + name.toLowerCase() + ' × ' + amount
          : stationName + '\n' + text(inputs) + ' → ' + icons[product] + ' ' + amount
        if (job.full) el.textContent = name + ' full'
      }
      el.setAttribute('aria-label', (op === 7 ? markets[arg] : labels[product]) + ' · ' + el.textContent)
    }
    if (i === 6) {
      const oven = available.find((j) => j.op === 4)
      $('work-stock').textContent = oven.choices
        ? 'Choose a recipe at the oven'
        : oven.batch?.left
          ? labels[oven.product] + ' · Queue done in ' + oven.batch.left + 's'
          : oven.wait
            ? 'Baking ' + labels[oven.product].toLowerCase() + ' · ' + oven.wait + 's'
            : 'Collect at the oven'
    }
  }
  async function submit(job, point = player, at = Date.now()) {
    busy = true
    for (const id of ['mode-button', 'gear', 'wallet']) $(id).disabled = true
    const action = { op: job.op, arg: job.arg, zone: job.zone, x: point.x, z: point.z, at }
    const state = await account.work(action)
    if (!state) return
    const prior = s
    s = state
    busy = false
    for (const id of ['mode-button', 'gear', 'wallet']) $(id).disabled = false
    if (state.sales > prior.sales) saleAt = Date.now() + 1460
    changed(prior, state, { ...job, ...action })
    draw()
  }
  function pad(dt, waiting) {
    const j = padAt()
    if (j !== latched) {
      if (latched >= 0) {
        prices[latched].style.removeProperty('--paid')
        if (hold > 0 && hold < 1) upgradeNotice()
      }
      latched = j
      hold = 0
    }
    if (j < 0 || !openPad(i, j) || waiting || busy) return
    const [label, limit, cost] = upgradeOffer(i, j, s)
    if (isHire(i, j) ? onShift(s, j) : s.upgrades[j] >= limit) {
      hold = 1
      // A built hive or hired crew member only changes state on an explicit visit.
      if (j !== intent) return
      intent = -1
      if ((i === 8 && isHire(i, j)) || (i === 7 && j < 6 && s.upgrades.slice(0, 6).includes(0)))
        void submit({ op: i === 8 ? 10 : 11, arg: j })
      return
    }
    if (intent === j) {
      intent = -1
      hold = 1
    }
    if (hold >= 1) return
    const start = hold < 0.22
    hold = Math.min(1, hold + dt / 1.26)
    if (hold < 0.22) return
    if (s.coins < cost) {
      upgradeNotice(label, 'Earn ' + (cost - s.coins) + ' more coins', 'short')
      hold = 1
      return
    }
    if (start) upgradeNotice(label + ' · ' + cost + ' coins', improvement(i, j, s)[1], 'preview')
    prices[j].style.setProperty('--paid', hold * 100 + '%')
    if (hold >= 1) {
      path.length = 0
      prices[j].style.removeProperty('--paid')
      void submit({ op: 8, arg: j })
    }
  }
  // Replay positions crossed while a confirmation was in flight. Never replay a
  // purchase. The player must still be standing on its pad when the hold ends.
  function checkGround(waiting, crossing) {
    if (i === 6 && openOven(waiting, crossing)) return
    const at = Date.now(),
      tail = path.at(-1)
    if (!tail || Math.hypot(tail.x - player.x, tail.z - player.z) > 0.18)
      path.push({ x: player.x, z: player.z, at, goal: destination(), crossing })
    if (busy || waiting) return
    while (path.length) {
      const p = path.shift()
      if (at - p.at > 15000) continue
      const t = Math.floor(p.at / 1000)
      const job = pen
        ? contact(s, p, t, i)
        : (gather(i, s, p) ??
          (t === last ? available : worldJobs(i, s, t)).find(
            (j) =>
              !j.choices &&
              !j.disabled &&
              atJob(i, s, j, p) &&
              // A tap on another station must not spend ingredients on the way there.
              (!p.goal || j.op > 5 || !j.inputs.length || atJob(i, s, j, p.goal)),
          ))
      // A route arrow may skirt a trough or stall on either side of the
      // border. Allow field harvests, but never transact at passing stations.
      if (p.crossing && job && job.op !== 0 && job.op !== 6) continue
      if (job && (job.op !== 7 || canSell(p.at, job.arg))) {
        void submit(job, p, p.at)
        return
      }
    }
  }
  function walkToCow() {
    // Stay inside the feeding radius, clear of the cow's head.
    const p = station(i, 3)
    walk(p.x - 0.32, p.z + 0.17)
  }
  function penTap(x, z, market) {
    let point
    if (market) point = sale
    else if (Math.hypot(x - feeder.x, z - feeder.z + 0.38) < 1.02)
      point = { x: feeder.x + 0.82, z: feeder.z + 0.1 }
    else if (pickupOpen() && Math.hypot(x - basket.x, z - basket.z + 0.42) < 1.07)
      point = {
        x: basket.x + 1.53,
        z: basket.z + (player.z > basket.z ? 0.29 : -0.29),
      }
    else if (z < -3.2) {
      const { cut } = penAt(s, seconds(), i)
      const d = (p) => Math.hypot(x - p.x, z - p.z + 1)
      point = penPlots(s, i)
        .filter((p, k) => !(cut & (1 << k)) && d(p) < 1.65)
        .sort((a, b) => d(a) - d(b))[0]
    } else if (!sheep)
      point = nests.find(
        (p, j) => (j < nestCount(s) || s.site & (1 << j)) && Math.hypot(x - p.x, z - p.z + 0.32) < 0.66,
      )
    if (!point) return false
    walk(point.x, point.z)
    return true
  }
  // Suppress charging when restoring a saved position on a multi-level pad.
  if (latched >= 0) hold = 1
  draw()
  function project(screen, pixelsPerUnit, pin = 0) {
    const head = screen(player, 2.38)
    for (const marker of markers) {
      const { point, el } = marker
      if (el.hidden) continue
      const buy = el.classList.contains('build')
      const owned = el.classList.contains('owned')
      const base = buy && (!owned || pen)
      const h = base
        ? 0.08
        : el.classList.contains('buyer')
          ? 1.35
          : i === 7 && el.classList.contains('station')
            ? 0.04
            : 1.04
      const aboveCow = marker.id === 'station-2' && badges.has('station-3')
      // Leave the second cow and its purchase sign clear of the shared milk recipe.
      const dairy = point === dairyCow
      const { x, y } = dairy
        ? screen({ x: 1.16, z: station(i, 3).z }, 0.98)
        : screen(point, aboveCow ? 0.34 : h)
      if (buy) marker.icon = screen(point, 0.78)
      const mill = el.classList.contains('mill')
      const offscreen = x < -8 || x > innerWidth + 8
      if (offscreen && !(mill && pin)) {
        el.style.opacity = '0'
        continue
      }
      // Keep prices legible when the camera reveals just the edge of a pad.
      const margin = (buy && !offscreen) || (mill && pin) ? el.offsetWidth / 2 + 4 : 0
      const tagX = margin ? Math.max(margin, Math.min(innerWidth - margin, x)) : x
      const lift =
        Math.abs(tagX - head.x) < el.offsetWidth / 2 + 0.52 * pixelsPerUnit &&
        y + (base ? el.offsetHeight : 0) > head.y &&
        y < screen(player, 0.12).y + (base ? 0 : 22)
      const underFoot = base && nearSite(player, point, 940)
      const projected = underFoot ? screen(player, -0.52).y : lift ? screen(player, 2.62).y : y
      const top = mill
        ? projected + pin * Math.max(0, innerHeight * 0.17 + el.offsetHeight - projected)
        : projected
      const underHud = !buy && top < innerHeight * (aboveCow ? 0.13 : 0.19) && !nearSite(player, point, 2400)
      el.style.opacity = offscreen || underHud ? (mill ? String(pin) : '0') : '1'
      if (sheep && !offscreen && el === prices[2]) {
        // The shears price and pickup count share a row on small screens.
        const count = $('basket-label')
        const right = tagX + el.offsetWidth / 2
        if (right > 0)
          count.style.left = Math.max(parseFloat(count.style.left), right + 6 + count.offsetWidth / 2) + 'px'
      }
      el.style.transform =
        'translate(' +
        tagX +
        'px,' +
        top +
        'px) translate(-50%, ' +
        (base && (!lift || underFoot) ? '0%' : '-100%') +
        ')'
    }
  }
  // Only the active farm can receive input or submit actions.
  if (preview) {
    let revision = account.state.rev
    return (screen, scale) => {
      if (revision !== account.state.rev || last !== seconds()) {
        revision = account.state.rev
        s = snapshot()
        draw()
      }
      project(screen, scale)
    }
  }
  return {
    penTap,
    labelHit,
    canTend(action) {
      // Let the player reach the shared oven and collect their own batch.
      if (i === 6 && action.op === 24 && (nearOven() || (destination() && nearOven(destination()))))
        return false
      return !busy && (![17, 27].includes(action.op) || canSell(action.at, action.arg))
    },
    tend(action) {
      return submit(action, action, action.at)
    },
    get busy() {
      return busy
    },
    get payment() {
      return latched >= 0 && hold > 0.22 && hold < 1 ? { point: buildSites[i][latched], hold } : null
    },
    cancel() {
      if (!hold || hold === 1) upgradeNotice()
      intent = -1
    },
    project,
    tap(x, z, market, e) {
      const selected = labelHit(e)
      if (i === 6 && selected?.point === ovenPoint) {
        walkToOven()
        return true
      }
      const j = selected
        ? prices.indexOf(selected.el)
        : buildSites[i].findIndex((q, j) => {
            if (prices[j].hidden) return false
            const icon = markers[j].icon
            return (
              nearSite({ x, z }, q, 720) || (icon && Math.hypot(e.clientX - icon.x, e.clientY - icon.y) < 23)
            )
          })
      if (j >= 0) {
        if (prices[j].classList.contains('owned')) {
          if (selected) intent = j
        } else {
          // A new tap may start ONE more level without stepping off. Standing
          // still, holding a finger, or tapping mid-payment cannot buy twice.
          if (latched === j && hold === 1 && !busy) hold = 0
          if (latched !== j || hold === 0) {
            const [label, , cost] = upgradeOffer(i, j, s)
            upgradeNotice(label + ' · ' + cost + ' coins', improvement(i, j, s)[1], 'preview')
          }
        }
        walk(buildSites[i][j].x, buildSites[i][j].z)
        return true
      }
      if (
        !selected &&
        i === 5 &&
        dairy(s, i).second &&
        Math.hypot(x - secondCow.x, z - secondCow.z + 0.95) < 1.05
      ) {
        walkToCow()
        return true
      }
      if (
        selected?.point === dairyCow ||
        (!selected &&
          badges.has('station-3') &&
          Math.hypot(x - dairyCow.x, z - dairyCow.z + 0.95) < dairyCow.size * 0.7)
      ) {
        walkToCow()
        return true
      }
      if (!selected) {
        for (const op of [2, 4]) {
          if (i === 4 || !available.some((j) => j.op === op)) continue
          const p = station(i, op)
          const art = op === 2 ? { x: 1.26, z: -6.35 } : { x: p.x - 0.75, z: p.z - 1.6 }
          if (Math.hypot(x - art.x, z - art.z) < 1.17) {
            if (i === 6 && op === 4) walkToOven()
            else walk(p.x, p.z)
            return true
          }
        }
      }
      if (selected) {
        const p = selected.el === pasture ? grassTarget : selected.point
        walk(p.x, p.z)
        return true
      }
      if (pen) return penTap(x, z, market)
      if (i === 4) {
        const secondary = buildSites[4][0]
        const primary = station(i, 2)
        const hit = (q, mx, mz) =>
          Math.hypot(x - q.x, z - q.z + 0.45) < 0.9 || Math.hypot(x - mx, (z - mz) * 0.67) < 1.15
        const point =
          s.upgrades[0] && hit(secondary, 2.94, -3.1) ? secondary : hit(primary, 2.2, -5.7) ? primary : null
        if (point) {
          walk(point.x, point.z)
          return true
        }
      }
      if (i === 9) {
        const k = festivalStalls.findIndex(([sx, sz]) => Math.hypot(sx - x, sz - z - 1) < 1)
        if (k >= 0) {
          const p = jobPoint(i, s, { op: 7, arg: k + 1 })
          walk(p.x, p.z)
          return true
        }
      }
      if (z < -3.2) {
        const d = (p) => Math.hypot(x - p.x, z - p.z + (i === 7 ? 1.7 : 1))
        const crop = plots
          .filter((p, j) => cropAt(i, j) >= 0 && plotEnd(s, j) <= seconds() && d(p) < 1.12)
          .sort((a, b) => d(a) - d(b))[0]
        if (crop) {
          walk(crop.x, crop.z)
          return true
        }
      }
      const job = available.find((j) => {
        if (j.op === 7) return false
        const q = jobPoint(i, s, j)
        return Math.hypot(x - q.x, z - q.z + 1) < 1.1
      })
      if (job) {
        const q = jobPoint(i, s, job)
        if (job.op === 4 && i === 6) walkToOven()
        else if (job.op === 3) walkToCow()
        else walk(q.x, q.z)
        return true
      }
      return false
    },
    syncBalance() {
      s = account.state
      draw()
    },
    tick(waiting, dt, crossing) {
      if (seconds() !== last) draw()
      pad(dt, waiting || crossing)
      checkGround(waiting, crossing)
    },
  }
}
