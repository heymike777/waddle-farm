import { label as networkLabel } from './network.js'
import { truckGoods, truckRates, truckBonus, cargoDue, shipment, truckDay, rankFarms } from './truck.js'
import { labels } from './chapter.js'
import { rollupTime, truckFarms } from './chain.js'
import { truckModel } from './truck-art.js'

const $ = (id) => document.getElementById(id)
const names = [...labels, 'Potatoes']
function sticker(id) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  const use = document.createElementNS(ns, 'use')
  svg.setAttribute('viewBox', '0 0 48 48')
  svg.setAttribute('aria-hidden', 'true')
  use.setAttribute('href', '#' + id)
  svg.append(use)
  return svg
}
const pair = (n) => String(n).padStart(2, '0')
function countdown(ms) {
  const seconds = Math.ceil(ms / 1000)
  return (
    pair(Math.floor(seconds / 3600)) + ':' + pair(Math.floor(seconds / 60) % 60) + ':' + pair(seconds % 60)
  )
}
export function freightPanel(account, roster, stop, walk, bag) {
  const dialog = $('freight'),
    launch = $('truck-button'),
    manifest = $('manifest'),
    board = $('truck-board')
  const local = account.local
  const art = () =>
    roster.landscape(
      (tree) => {
        const { g, cargo } = truckModel(tree)
        g.rotation.y = -0.32
        cargo[3].position.y += 0.36
      },
      { size: 360, span: 6.25, aspect: 0.675, tilt: 0.29, center: 1.31 },
    )
  $('truck-icon').append(art())
  launch.hidden = false
  let offset = 0,
    synced = -Infinity,
    request,
    current,
    stored,
    lastSecond,
    prior = false,
    results,
    busy = false
  function syncTime() {
    if (local || performance.now() - synced < 60000) return
    request ??= rollupTime()
      .then((now) => {
        synced = performance.now()
        offset = now - Date.now()
      })
      .catch(() => {
        synced = performance.now() - 50000
      })
      .finally(() => {
        request = null
      })
    return request
  }
  function trip() {
    const day = truckDay(Date.now() + offset)
    if (current?.day !== day || stored !== account.state.truck) {
      stored = account.state.truck
      current = shipment(stored, day)
      lastSecond = undefined
    }
    return current
  }
  function tick() {
    const t = trip()
    const remaining = Math.max(0, (t.day + 1) * 86400000 - Date.now() - offset)
    const second = Math.ceil(remaining / 1000)
    if (second === lastSecond) return
    lastSecond = second
    const time = countdown(remaining)
    $('truck-clock').textContent = t.full ? '✓' : time.substring(0, 5)
    launch.classList.toggle('shipped', t.full)
    if (dialog.open) {
      $('truck-countdown').textContent = (t.full ? 'Next truck in ' : 'Leaves in ') + time
      if (dialog.dataset.day !== String(t.day)) render()
    }
  }
  function render() {
    const t = trip()
    dialog.dataset.day = String(t.day)
    $('truck-weekly').textContent = t.score.toLocaleString('en-US')
    $('truck-total').textContent = t.total.toLocaleString('en-US')
    $('manifest-tab').setAttribute('aria-pressed', String(!manifest.hidden))
    $('scores-tab').setAttribute('aria-pressed', String(manifest.hidden))
    if (manifest.hidden) return leaderboard()
    const due = cargoDue(t, bag())
    const rows = truckGoods.map((id, i) => {
      const row = document.createElement('div')
      const n = t.loaded[i],
        limit = t.limits[i]
      const icon = sticker('cargo-' + id),
        count = document.createElement('strong'),
        rate = document.createElement('small')
      count.textContent = n + ' / ' + limit
      if (n === limit) rate.textContent = 'Loaded ✓'
      else rate.append(sticker('crystal'), truckRates[i] + ' each')
      row.style.setProperty('--loaded', (100 * n) / limit + '%')
      row.className = n === limit ? 'loaded' : due[i] ? 'ready' : ''
      row.setAttribute(
        'aria-label',
        names[id] +
          ' ' +
          n +
          ' of ' +
          limit +
          ', ' +
          truckRates[i] +
          (truckRates[i] === 1 ? ' crystal each' : ' crystals each'),
      )
      row.title = names[id]
      row.append(icon, count, rate)
      return row
    })
    $('freight-goods').replaceChildren(...rows)
    const fill = $('truck-fill')
    fill.max = t.limits.reduce((a, b) => a + b, 0)
    fill.value = t.loaded.reduce((a, b) => a + b, 0)
    $('truck-loaded').textContent = fill.value + ' / ' + fill.max + (t.full ? ' sent!' : ' loaded')
    const bonus = $('truck-bonus')
    bonus.textContent = t.bonusPaid ? 'Bonus earned ✓' : 'Full truck +' + truckBonus
    if (!t.bonusPaid) bonus.append(sticker('crystal'))
    manifest.querySelector('p').textContent = t.full
      ? 'Come back at 00:00 UTC for a new order.'
      : 'Step on the purple pad to load matching goods. The rest stays in your bag.'
    const items = due.reduce((a, b) => a + b, 0)
    $('to-truck').textContent = t.full
      ? 'Back to farm'
      : items
        ? 'Walk to truck · ' + items + (items === 1 ? ' item' : ' items')
        : 'Visit loading dock'
  }
  function leaderboard() {
    $('truck-week').textContent = prior ? 'Last week' : 'This week'
    $('truck-week').setAttribute(
      'aria-label',
      prior ? 'Last week. Show this week' : 'This week. Show last week',
    )
    $('truck-week').classList.toggle('previous', prior)
    const list = $('truck-ranks')
    const note = $('rank-note')
    const standing = $('truck-standing').querySelector('strong')
    list.scrollTop = 0
    if (busy) {
      standing.textContent = 'Checking farms…'
      list.replaceChildren()
      note.textContent = ''
      return
    }
    const rows = rankFarms(
      [
        ...(results?.farms ?? []),
        { wallet: account.wallet, rev: account.state.rev, truck: account.state.truck },
      ],
      trip().day,
      prior,
    )
    list.replaceChildren(
      ...rows.map(({ rank, wallet, points }) => {
        const row = document.createElement('li')
        const amount = document.createElement('strong')
        const me = wallet === account.wallet
        row.classList.toggle('self', me)
        const place = document.createElement('span')
        place.textContent = '#' + rank
        place.dataset.rank = rank
        amount.append(points.toLocaleString('en-US'), sticker('crystal'))
        row.append(place, me ? 'You' : wallet.slice(0, 5) + '…' + wallet.slice(-4), amount)
        return row
      }),
    )
    const me = rows.find((row) => row.wallet === account.wallet)
    standing.textContent = me
      ? 'Your rank · #' + me.rank
      : rows.length
        ? 'Top farms'
        : prior
          ? 'No deliveries last week.'
          : 'No deliveries this week.'
    note.textContent =
      (local
        ? `Local preview only. Your score stays out of the ${networkLabel} leaderboard.`
        : results?.partial
          ? 'Some farms are unavailable. Rankings are incomplete.'
          : `Solana ${networkLabel} · MagicBlock`) +
      ' Weeks start Monday at 00:00 UTC. Equal scores share a rank.'
  }
  $('scores-tab').onclick = async () => {
    board.hidden = false
    manifest.hidden = true
    if (local || busy) return render()
    busy = true
    render()
    try {
      results = await truckFarms()
    } catch {
      results = { farms: [], partial: true }
    } finally {
      busy = false
      if (dialog.open && !board.hidden) render()
    }
  }
  $('truck-week').onclick = () => {
    prior = !prior
    leaderboard()
  }
  $('manifest-tab').onclick = () => {
    manifest.hidden = false
    board.hidden = true
    render()
  }
  $('to-truck').onclick = () => {
    dialog.close()
    if (!trip().full) void walk()
  }
  $('truck-close').onclick = () => dialog.close()
  launch.onclick = () => {
    stop()
    if (!$('truck-art').firstChild) $('truck-art').append(art())
    manifest.hidden = prior = false
    board.hidden = true
    dialog.showModal()
    lastSecond = undefined
    render()
    tick()
    void syncTime()
  }
  $('dock-sign').onclick = () => (cargoDue(trip(), bag()).some(Boolean) ? walk() : launch.click())
  return { trip, tick, syncTime }
}
