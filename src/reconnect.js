import { track } from './telemetry.js'
export function temporary(error) {
  return (
    !navigator.onLine ||
    error?.name === 'TimeoutError' ||
    /failed to fetch|fetch failed|networkerror|load failed|network request failed|timed out|RPC (408|429|5\d\d)\b/i.test(
      error?.message,
    )
  )
}
// A request may have landed even if its response was lost. Probe the saved
// session read-only, then bootstrap from the authoritative revision. Never
// replay a purchase, delivery, signature or an unconfirmed action batch.
export function reconnect(probe, onFailure) {
  const panel = document.getElementById('connection')
  const text = panel.querySelector('p'),
    retry = panel.querySelector('button')
  if (panel.open) return
  track('disconnect')
  panel.oncancel = (e) => e.preventDefault()
  panel.showModal()
  let timer,
    delay = 1500,
    running = false
  function cleanup() {
    clearTimeout(timer)
    window.removeEventListener('online', check)
    panel.close()
  }
  async function check() {
    if (running) return
    clearTimeout(timer)
    if (!navigator.onLine) {
      text.textContent = 'Offline. We’ll check your saved farm when the connection returns.'
      return
    }
    running = retry.disabled = true
    text.textContent = 'Checking your latest MagicBlock save…'
    try {
      await probe()
      const response = await fetch(location.pathname, {
        method: 'HEAD',
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      })
      if (!response.ok) throw Error('RPC ' + response.status)
      track('recovered')
      location.reload()
    } catch (error) {
      if (!temporary(error)) {
        cleanup()
        onFailure(error)
        return
      }
      text.textContent =
        'Could not reach your farm. Retrying automatically. Unconfirmed actions may be missing.'
      running = retry.disabled = false
      timer = setTimeout(check, delay)
      delay = Math.min(delay * 2, 30000)
    }
  }
  retry.onclick = check
  window.addEventListener('online', check)
  void check()
}
