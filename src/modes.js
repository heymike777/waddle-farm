import { island } from './island.js'
import { adventure, challenge, formatTime, practicePoints, practiceSeconds } from './progression.js'
import { soldCarrots } from './market.js'

const $ = (id) => document.getElementById(id)
export function modes({ account, roster, stopMovement, enterPractice, leavePractice }) {
  const screen = $('modes'),
    launcher = $('mode-button'),
    go = $('mode-go'),
    back = $('mode-back'),
    close = $('mode-close')
  const tabs = [$('adventure-tab'), $('weekly-tab')]
  let weeklyBanner
  const farms = ['Carrot Valley', 'Potato Hills']
  const active = account.state?.active ?? 0
  let selected = active
  let progress = adventure(account.state?.sales ?? 0, !!account.state?.worker, account.offline, active)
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
  async function travel() {
    if (switching) return
    switching = true
    screen.inert = true
    go.textContent = 'Traveling…'
    // Keep the old scene paused until the new field loads or recovery opens.
    await account.travel(selected)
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
  function map() {
    const state = account.state
    const stages = farms.map((_, i) => {
      const field = state?.fields[i]
      return i === active ? progress : adventure(field?.sales ?? 0, !!field?.worker, account.offline, i)
    })
    for (const [i, button] of islands.entries()) {
      if (!button.querySelector('canvas'))
        button.prepend(roster.landscape((tree) => island(tree, false, i === 1)))
      button.setAttribute('aria-pressed', String(selected === i))
      button.classList.toggle('locked', i === 1 && !stages[0].complete)
    }
    const current = stages[selected]
    const mask = state?.stars?.[selected]
    const locked = selected === 1 && !stages[0].complete
    const here = selected === active
    $('mode-stage').textContent = 'Farm ' + (selected + 1) + (here ? ' · Here' : locked ? ' · Locked' : '')
    $('mode-stat').textContent = (state?.xp ?? progress.xp).toLocaleString('en-US') + ' XP'
    $('mode-title').textContent = farms[selected]
    rows(
      current.goals.map((goal, i) => [
        goal.label,
        count(goal),
        mask === undefined ? goal.value >= goal.target : !!(mask & (1 << i)),
      ]),
    )
    let note =
      current.stars === 3
        ? 'All three stars earned!'
        : current.complete
          ? selected
            ? 'Farm complete! Keep playing for extra stars.'
            : 'Potato Hills unlocked! Select the island to travel.'
          : selected
            ? 'Pick only the crop each rabbit asks for. Orders alternate between potatoes and carrots.'
            : 'Sell 50 carrots to unlock Potato Hills. Each star gives 250 XP.'
    if (locked) note = 'Sell 50 carrots in Carrot Valley to unlock this farm.'
    else if (!here && !account.wallet)
      note = 'Travel is available in the online game with a connected wallet.'
    else if (!here && state.version === 1)
      note = 'Choose “Save to Solana & sign out” in My farm, then reconnect to upgrade your farm.'
    $('mode-note').textContent = note
    go.disabled = !here && (locked || state?.version !== 2)
    go.textContent = here ? 'Continue adventure' : locked ? 'Farm locked' : 'Travel to ' + farms[selected]
    go.onclick = here ? () => screen.close() : travel
  }
  function show(weekly) {
    const event = run?.event ?? challenge(Date.now())
    const i = Number(weekly)
    for (const [index, tab] of tabs.entries()) tab.setAttribute('aria-pressed', String(index === i))
    $('mode-tabs').hidden = !!run
    screen.classList.toggle('weekly', weekly)
    if (weekly) {
      weeklyBanner ??= roster.landscape((tree) => island(tree, true))
      $('mode-art').replaceChildren(weeklyBanner)
    } else $('mode-art').replaceChildren(...islands)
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
      enterPractice()
      const now = Date.now()
      const event = challenge(now)
      run = { event, points: 0, sales: 0, deadline: now + practiceSeconds * 1000, ended: false }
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
    sold(sales) {
      if (run) {
        const previous = run.points
        run.sales = sales
        run.points = practicePoints(sales, run.event.bonusEvery)
        $('total').textContent = run.points
        return (sales % run.event.bonusEvery === 0 ? 'Bonus! +' : '+') + (run.points - previous) + ' pts'
      }
      const old = progress
      progress = adventure(sales, !!account.state?.worker, account.offline, active)
      hud()
      if (progress.complete && !old.complete)
        return active ? 'Potato Hills complete! +250 XP' : 'Potato Hills unlocked! +250 XP'
      if (progress.stars > old.stars) return 'Star earned! +250 XP'
    },
  }
}
