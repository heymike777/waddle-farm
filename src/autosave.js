import { label as networkLabel } from './network.js'
// Plain (non-delegated) fee payers have ten live commits per delegation.
// Fit a four-hour session into nine scheduled saves and reserve one for hiding.
// The final commit-and-undelegate is separate, even at the limit.
const minute = 60_000
const limit = 10

export function autosave({ state, confirmed, commit, changed, now = () => performance.now() }) {
  let count = state().checkpoints
  let next = now() + minute
  let inFlight = false,
    retry = false,
    stopped = false
  let followUp = false

  function status() {
    if (inFlight) return 'Saving to Solana…'
    if (count >= limit) return 'Auto-save limit reached · Save & sign out to renew'
    if (retry) return 'Saved on MagicBlock · Retrying Solana backup'
    if (state().rev > confirmed) return 'Saved on MagicBlock · Solana backup pending'
    return `Saved to Solana ${networkLabel}`
  }

  async function save(leaving = false) {
    const { rev, checkpoints } = state()
    count = Math.max(count, checkpoints)
    if (stopped || rev <= confirmed || count >= limit) return
    if (!leaving && (now() < next || count >= limit - 1)) return
    if (inFlight) {
      if (leaving) followUp = true
      return
    }
    inFlight = true
    changed(status())
    try {
      const snapshot = await commit(rev)
      confirmed = Math.max(confirmed, snapshot.rev)
      count = Math.max(count, snapshot.checkpoints)
      next = now() + 30 * minute
      retry = false
    } catch {
      // A backup failure must never stall the gameplay queue or sign the user out.
      retry = true
      next = now() + minute
    } finally {
      inFlight = false
      if (!stopped) changed(status())
      if (followUp) {
        followUp = false
        if (state().rev > rev) void save(true)
      }
    }
  }

  return {
    save,
    status,
    dirty: () => state().rev > confirmed && count < limit,
    stop() {
      stopped = true
    },
  }
}
