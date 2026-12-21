import './preferences.css'
import { mix, unlock, sound } from './sound.js'
import { privateMode, setTracking } from './telemetry.js'
const $ = (id) => document.getElementById(id)
const key = 'pocket-harvest.preferences'
const defaults = { music: 32, effects: 72, muted: false, hints: true, tracking: true }
export const preferences = { ...defaults }
try {
  const prefs = JSON.parse(localStorage.getItem(key))
  for (const [id, value] of Object.entries(defaults)) {
    const v = prefs?.[id]
    if (typeof v === typeof value && (typeof v === 'boolean' || (v >= 0 && v <= 100))) preferences[id] = v
  }
} catch {
  /* A private tab can still use in-memory preferences. */
}
function apply() {
  mix(preferences)
  setTracking(preferences.tracking)
  $('options-button').classList.toggle(
    'muted',
    preferences.muted || (!preferences.music && !preferences.effects),
  )
}
if (privateMode) {
  preferences.tracking = false
  $('tracking').disabled = true
  $('privacy').textContent = 'Your browser’s privacy preference disables analytics.'
}
apply()
export function installSettings(stop) {
  for (const [id, value] of Object.entries(preferences)) {
    const el = $(id),
      slider = el.type === 'range'
    const label = () => {
      if (slider) el.previousElementSibling.textContent = el.value + '%'
    }
    if (slider) el.value = value
    else el.checked = value
    label()
    el.oninput = () => {
      preferences[id] = slider ? el.valueAsNumber : el.checked
      if (slider && el.valueAsNumber) preferences.muted = $('muted').checked = false
      label()
      apply()
      unlock()
      try {
        localStorage.setItem(key, JSON.stringify(preferences))
      } catch {}
    }
  }
  $('effects').onchange = () => sound('pick')
  $('options-button').onclick = () => {
    stop()
    $('options').showModal()
  }
  for (const event of ['pointerdown', 'keydown', 'touchend'])
    addEventListener(event, unlock, { passive: true, capture: true })
}
const coach = $('coach'),
  banner = $('opening')
let last = '',
  timer
export function guide(title = '', detail = '', order = false) {
  const text = preferences.hints && banner.hidden ? title : ''
  if (last === text + detail + order) return
  last = text + detail + order
  coach.hidden = !text
  coach.firstElementChild.textContent = text
  coach.lastElementChild.textContent = detail
  $('order').classList.toggle('cue', !!text && order)
}
export function celebrate(name, direction) {
  guide()
  banner.querySelector('strong').textContent = name
  banner.lastElementChild.textContent = direction
  banner.hidden = false
  sound('area')
  clearTimeout(timer)
  timer = setTimeout(() => (banner.hidden = true), 4200)
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (let i = 0; i < 38; i++) {
    const bit = document.createElement('i')
    bit.className = 'confetti'
    bit.style.background = ['#fff2ac', '#ff964a', '#fc4882', '#75ffda', '#ffd318'][i % 5]
    document.body.append(bit)
    const x = (i % 2 ? 1 : -1) * (12 + Math.random() * 40)
    const rise = 4 + Math.random() * 18
    const anim = bit.animate(
      [
        { transform: 'scale(0)' },
        {
          transform:
            'translate(' + x * 0.6 + 'vw,-' + rise + 'vh) rotate(' + Math.round(Math.random() * 360) + 'deg)',
          opacity: 1,
          offset: 0.32,
        },
        { transform: 'translate(' + x + 'vw,55vh) rotate(670deg)', opacity: 0 },
      ],
      { duration: 1400 + Math.random() * 1000, delay: i * 9, fill: 'both' },
    )
    anim.onfinish = () => bit.remove()
  }
}
