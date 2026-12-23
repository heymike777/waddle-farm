import { storageKeyFor } from './network.js'
import { unlocked, landCost, rank, route, neighbour } from './estate.js'
import { farms, hints, stageProgress } from './chapter.js'
import { island } from './island.js'
import { adventure, challenge, formatTime, practicePoints, practiceSeconds } from './progression.js'
import { soldCarrots } from './market.js'

const $ = (id) => document.getElementById(id)
export function modes({ account, roster, stopMovement, enterPractice, leavePractice, travelTo }) {
  const screen = $('modes'),
    launcher = $('mode-button'),
    go = $('mode-go'),
    back = $('mode-back'),
    close = $('mode-close')
  const adventureTab = $('adventure-tab')
  let weeklyBanner

  let active = account.state?.active ?? 0
  let selected = active
  let progress =
    active >= 2
      ? stageProgress(active, account.state)
      : adventure(account.state?.sales ?? 0, !!account.state?.worker, account.offline, active, account.state)
  let run = null
  let switching = false
  function best(event, score) {
    const key = storageKeyFor('practice.') + (account.wallet ?? 'offline')
    try {
      const data = JSON.parse(localStorage.getItem(key) || 'null')
      const previous = data?.week === event.week && Number.isSafeInteger(data.best) ? data.best : 0
      if (score > previous) localStorage.setItem(key, JSON.stringify({ week: event.week, best: score }))
      return Math.max(previous, score || 0)
    } catch {
      return score || 0
    }
  }
  function hud() {
    document.body.classList.toggle('practicing', !!run)
    $('mode-name').textContent = run ? 'Practice' : account.demo ? 'Demo Mode' : 'Adventure'
    $('mode-progress').textContent = run
      ? formatTime((run.deadline - Date.now()) / 1000)
      : count(progress.goals[0])
    launcher.setAttribute('aria-label', run ? 'Practice menu' : account.demo ? 'Demo map' : 'Game modes')
  }
  function rows(entries) {
    $('mode-list').replaceChildren(
      ...entries.map(([label, value, star]) => {
        const row = document.createElement('li')
        if (star !== undefined) {
          const icon = document.createElement('i')
          icon.className = star ? 'star earned' : 'star'
          icon.setAttribute('aria-label', star ? 'Earned' : 'Goal')
          row.append(icon)
        }
        const number = document.createElement('strong')
        number.textContent = value
        row.append(document.createTextNode(label), number)
        return row
      }),
    )
  }
  const count = ({ value, target }) => Math.min(value, target) + ' / ' + target
  async function travel(destination) {
    if (switching) return
    switching = true
    screen.inert = true
    go.textContent = 'Moving…'
    try {
      await travelTo(destination)
      screen.close()
    } finally {
      switching = false
      screen.inert = false
    }
  }
  function travelIssue(destination) {
    if (!account.wallet) return 'Travel requires a connected wallet in the online game.'
    if (account.state.version < (destination >= 2 ? 3 : 2))
      return 'Use “Save to Solana & sign out” in My farm, then reconnect once to upgrade.'
  }
  function offerTravel(destination) {
    go.textContent = 'Visit ' + farms[destination]
    go.onclick = () => travel(destination)
  }
  function updateProgress(next) {
    const old = progress
    progress = next
    hud()
    const bonus = (progress.stars - old.stars) * 250
    if (bonus > 0) return 'Star earned! +' + bonus + ' XP'
  }
  const islands = farms.map((name, index) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'destination'
    button.setAttribute('aria-label', name)
    button.onclick = () => {
      selected = index
      map()
    }
    const label = document.createElement('span')
    label.textContent = name
    button.append(label)
    return button
  })
  const pages = Array.from({ length: 5 }, (_, i) => {
    const button = document.createElement('button')
    button.textContent = 2 * i + 1 + '–' + (2 * i + 2)
    button.onclick = () => {
      selected = route[i * 2]
      map()
    }
    return button
  })
  $('map-pages').replaceChildren(...pages)
  function map() {
    const state = account.state
    const stages = farms.map((_, i) => {
      const field = state?.fields[i]
      return i === active
        ? progress
        : i >= 2
          ? stageProgress(i, field)
          : adventure(field?.sales ?? 0, !!field?.worker, account.offline, i, field)
    })
    const page = Math.floor(rank(selected) / 2)
    const lockedAt = (i) => !unlocked(state, i)
    pages.forEach((b, i) => b.setAttribute('aria-pressed', String(i === page)))
    const pair = route.slice(2 * page, 2 * page + 2).map((i) => islands[i])
    if ($('mode-art').firstChild !== pair[0]) $('mode-art').replaceChildren(...pair)
    for (const [i, button] of islands.entries()) {
      if (!pair.includes(button)) continue
      if (!button.querySelector('canvas')) button.prepend(roster.landscape((tree) => island(tree, false, i)))
      button.setAttribute('aria-pressed', String(selected === i))
      button.classList.toggle('locked', lockedAt(i))
    }
    const current = stages[selected]
    const mask = state?.stars?.[selected]
    const here = selected === active
    const locked = !here && lockedAt(selected)
    $('mode-stage').textContent =
      'Zone ' + (rank(selected) + 1) + (here ? ' · Here' : locked ? ' · Locked' : '')
    $('mode-stat').textContent = (state?.xp ?? progress.xp).toLocaleString('en-US') + ' XP'
    $('mode-title').textContent = farms[selected]
    rows(
      current.goals.map((goal, i) => [
        goal.label,
        count(goal),
        mask === undefined ? goal.value >= goal.target : !!(mask & (1 << i)),
      ]),
    )
    const issue = !here && travelIssue(selected)
    const remaining = landCost(selected) - (rank(selected) === state?.frontier + 1 ? state.paid : 0)
    let note = hints[selected]
    if (account.demo && selected === 0)
      note =
        'Start in Wheat Fields. Carry wheat to Sunny Coop or store it and hire a transporter at the coop.'
    if (current.stars === 3) note = 'All three stars earned!'
    if (locked)
      note =
        'Stand on the coin platform on the left of ' +
        farms[neighbour(selected, -1)] +
        '. Deposits are saved.'
    if (issue) note = issue
    $('mode-note').textContent = note
    go.disabled = locked || !!issue
    if (here) {
      go.textContent = 'Back to farm'
      go.onclick = () => screen.close()
    } else if (locked) {
      go.textContent = remaining.toLocaleString('en-US') + ' coins left'
      go.onclick = null
    } else offerTravel(selected)
  }
  function show(weekly) {
    const event = run?.event ?? challenge(Date.now())
    adventureTab.setAttribute('aria-pressed', String(!weekly))
    $('mode-tabs').hidden = !!run
    screen.classList.toggle('weekly', weekly)
    if (weekly) {
      weeklyBanner ??= roster.landscape((tree) => island(tree, true))
      $('mode-art').replaceChildren(weeklyBanner)
    }
    close.hidden = !!run?.ended
    back.hidden = !run
    go.disabled = false
    if (!weekly) {
      map()
      return
    }
    $('mode-stage').textContent = 'Practice'
    $('mode-title').textContent = run?.ended ? 'Time’s up!' : 'Carrot Rush'
    $('mode-stat').textContent = 'Best · ' + best(event) + ' pts'
    if (run) {
      rows([
        ['Carrots sold', soldCarrots(run.sales)],
        ['Orders filled', run.sales],
        ['Your score', run.points + ' pts'],
      ])
      $('mode-note').textContent = run.ended
        ? 'Personal bests stay on this device.'
        : 'The clock keeps running while this menu is open.'
      back.textContent = run.ended ? 'Back to adventure' : 'End practice'
      back.onclick = () => {
        run = null
        leavePractice()
        hud()
        screen.close()
      }
      go.textContent = run.ended ? 'Practice again' : 'Resume practice'
      go.onclick = run.ended ? start : () => screen.close()
      return
    }
    rows([
      ['Each carrot sold', '+1 pt'],
      ['Each completed order', '+10 pts'],
      ['Every ' + { 3: '3rd', 4: '4th', 5: '5th' }[event.bonusEvery] + ' order', '+25 pts'],
    ])
    const available = account.wallet || account.offline
    $('mode-note').textContent = available
      ? 'Fresh farm. Local best resets Monday at 00:00 UTC. No prizes.'
      : 'Finish your first delivery and connect your wallet to practice.'
    go.disabled = !available
    go.textContent = 'Start practice · ' + formatTime(practiceSeconds)
    go.onclick = start
  }
  function open() {
    stopMovement()
    selected = active
    show(!!run)
    if (!screen.open) screen.showModal()
  }
  async function start() {
    if (switching) return
    switching = true
    screen.inert = true
    try {
      if (!run && account.wallet) {
        go.textContent = 'Saving adventure…'
        const coins = await account.settle()
        if (coins === undefined) {
          screen.close()
          return
        }
      }
      const now = Date.now()
      const event = challenge(now)
      run = { event, points: 0, sales: 0, deadline: now + practiceSeconds * 1000, ended: false }
      enterPractice()
      hud()
      screen.close()
    } finally {
      screen.inert = false
      switching = false
    }
  }
  screen.oncancel = (e) => {
    if (switching || run?.ended) e.preventDefault()
  }
  close.onclick = () => screen.close()
  adventureTab.onclick = () => show(false)
  launcher.onclick = open
  hud()
  return {
    moved(state) {
      active = selected = state.active
      progress =
        active >= 2
          ? stageProgress(active, state)
          : adventure(state.sales, state.worker, false, active, state)
      hud()
    },
    get active() {
      return !!run
    },
    get paused() {
      return screen.open
    },
    tick() {
      if (!run || run.ended) return
      if (Date.now() >= run.deadline) {
        run.ended = true
        best(run.event, run.points)
        open()
      }
      const remaining = formatTime((run.deadline - Date.now()) / 1000)
      if ($('mode-progress').textContent !== remaining) $('mode-progress').textContent = remaining
    },
    updated() {
      return updateProgress(stageProgress(active, account.state))
    },
    sold(sales) {
      if (run) {
        const previous = run.points
        run.sales = sales
        run.points = practicePoints(sales, run.event.bonusEvery)
        $('total').textContent = run.points
        return (sales % run.event.bonusEvery === 0 ? 'Bonus! +' : '+') + (run.points - previous) + ' pts'
      }
      return updateProgress(adventure(sales, !!account.state?.worker, account.offline, active, account.state))
    },
  }
}
