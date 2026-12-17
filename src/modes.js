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
  const banners = []
  let progress = adventure(account.state?.sales ?? 0, !!account.state?.worker, account.offline)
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
      : Math.min(50, progress.sold) + ' / 50'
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
  function show(weekly) {
    const event = run?.event ?? challenge(Date.now())
    const i = Number(weekly)
    for (const [index, tab] of tabs.entries()) tab.setAttribute('aria-pressed', String(index === i))
    $('mode-tabs').hidden = !!run
    screen.classList.toggle('weekly', weekly)
    banners[i] ??= roster.landscape((tree) => island(tree, weekly))
    $('mode-art').replaceChildren(banners[i])
    close.hidden = !!run?.ended
    back.hidden = !run
    go.disabled = false
    if (!weekly) {
      $('mode-stage').textContent = progress.complete ? 'Farm complete' : 'Farm 1'
      $('mode-stat').textContent = progress.xp.toLocaleString('en-US') + ' XP'
      $('mode-title').textContent = 'Carrot Valley'
      rows(
        progress.goals.map(({ label, value, target }) => [
          label,
          Math.min(value, target) + ' / ' + target,
          value >= target,
        ]),
      )
      $('mode-note').textContent =
        progress.stars === 3
          ? 'All three stars earned!'
          : progress.complete
            ? 'Carrot Valley complete! Keep playing for extra stars.'
            : 'Sell 50 carrots to complete the farm. Each star gives 250 XP.'
      go.textContent = 'Continue adventure'
      go.onclick = () => screen.close()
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
      progress = adventure(sales, !!account.state?.worker, account.offline)
      hud()
      if (progress.complete && !old.complete) return 'Carrot Valley complete! +250 XP'
      if (progress.stars > old.stars) return 'Star earned! +250 XP'
    },
  }
}
