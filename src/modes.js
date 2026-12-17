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
  const tabs = [$('adventure-tab'), $('weekly-tab')]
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
    const key = 'pocket-harvest.practice.' + (account.wallet ?? 'offline')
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
    $('mode-name').textContent = run ? 'Practice' : 'Adventure'
    $('mode-progress').textContent = run
      ? formatTime((run.deadline - Date.now()) / 1000)
      : count(progress.goals[0])
    launcher.setAttribute('aria-label', run ? 'Practice menu' : 'Game modes')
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
    go.textContent = 'Go to ' + farms[destination]
    go.onclick = () => travel(destination)
  }
  function celebrate(bonus) {
    stopMovement()
    const next = active + 1
    const finale = next === farms.length
    const issue = !finale && travelIssue(next)
    screen.classList.remove('weekly')
    screen.classList.add('celebrating')
    screen.setAttribute('aria-labelledby', 'completion-heading mode-title')
    $('mode-tabs').hidden = close.hidden = true
    $('completion').hidden = back.hidden = go.disabled = false
    $('completion-heading').textContent = farms[active] + ' complete!'
    const stars = $('completion-stars')
    stars.setAttribute('aria-label', progress.stars + ' of 3 stars')
    // Put the first earned star in the middle of the crown.
    for (const [rank, index] of [1, 0, 2].entries())
      stars.children[index].classList.toggle('earned', rank < progress.stars)
    $('mode-art').replaceChildren(roster.landscape((tree) => island(tree, finale, next)))
    $('mode-stage').textContent = finale ? 'All 10 zones' : 'Zone ' + (next + 1) + ' unlocked!'
    $('mode-stat').textContent = '+' + bonus + ' XP'
    $('mode-title').textContent = finale ? 'Adventure complete!' : farms[next]
    if (finale) {
      $('mode-note').textContent = account.state.stars.every((mask) => mask === 7)
        ? 'You collected all 30 stars!'
        : 'Revisit any farm to collect all 30 stars.'
    } else $('mode-note').textContent = issue || hints[next]
    if (finale || issue) {
      go.textContent = 'View adventure map'
      go.onclick = open
    } else offerTravel(next)
    back.textContent = 'Stay on this farm'
    back.onclick = () => screen.close()
    if (!screen.open) screen.showModal()
  }
  function updateProgress(next) {
    const old = progress
    progress = next
    hud()
    const bonus = (progress.stars - old.stars) * 250
    if (progress.complete && !old.complete) celebrate(bonus)
    else if (bonus > 0) return 'Star earned! +' + bonus + ' XP'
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
      selected = i * 2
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
    const page = Math.floor(selected / 2)
    const lockedAt = (i) => i > 0 && !stages[i - 1].complete
    pages.forEach((b, i) => b.setAttribute('aria-pressed', String(i === page)))
    const pair = islands.slice(2 * page, 2 * page + 2)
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
    $('mode-stage').textContent = 'Zone ' + (selected + 1) + (here ? ' · Here' : locked ? ' · Locked' : '')
    $('mode-stat').textContent = (state?.xp ?? progress.xp).toLocaleString('en-US') + ' XP'
    $('mode-title').textContent = farms[selected]
    rows(
      current.goals.map((goal, i) => [
        goal.label,
        count(goal),
        mask === undefined ? goal.value >= goal.target : !!(mask & (1 << i)),
      ]),
    )
    const destination = here && current.complete && selected + 1 < farms.length ? selected + 1 : selected
    const issue = destination !== active && travelIssue(destination)
    let note = hints[selected]
    if (current.complete)
      note = current.stars === 3 ? 'All three stars earned!' : 'Come back anytime for the remaining stars.'
    if (locked) note = 'Complete ' + farms[selected - 1] + ' to unlock this zone.'
    else if (issue) note = issue
    $('mode-note').textContent = note
    go.disabled = locked || (!here && !!issue)
    if (destination === active || (here && issue)) {
      go.textContent = 'Continue adventure'
      go.onclick = () => screen.close()
    } else if (locked) {
      go.textContent = 'Zone locked'
      go.onclick = null
    } else offerTravel(destination)
  }
  function show(weekly) {
    screen.classList.remove('celebrating')
    screen.setAttribute('aria-labelledby', 'mode-title')
    $('completion').hidden = true
    const event = run?.event ?? challenge(Date.now())
    const i = Number(weekly)
    for (const [index, tab] of tabs.entries()) tab.setAttribute('aria-pressed', String(index === i))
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
  tabs.forEach((tab, i) => (tab.onclick = () => show(i === 1)))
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
