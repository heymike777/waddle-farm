import { validEvent } from './events.js'
const counts = new Map()
export const privateMode = navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true
let active = false,
  zone = 0
export function setTracking(enabled) {
  active = enabled && !privateMode && location.protocol === 'https:'
  if (!active) counts.clear()
}
export function track(name, area = zone) {
  if (!active || !validEvent([name, area, 1])) return
  const key = name + area
  const row = counts.get(key) ?? [name, area, 0]
  row[2] = Math.min(999, row[2] + 1)
  counts.set(key, row)
}
export function setArea(id) {
  zone = id
}
function send() {
  if (!active || !counts.size) return
  const rows = [...counts.values()].slice(0, 20)
  for (const [name, area] of rows) counts.delete(name + area)
  void fetch('/api/events', {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rows),
    keepalive: true,
  }).catch(() => {})
}
setInterval(send, 30000)
addEventListener('pagehide', send)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) send()
})
addEventListener('error', () => track('script_error'))
addEventListener('unhandledrejection', () => track('promise_error'))
document.addEventListener('webglcontextlost', () => track('graphics_error'), true)
