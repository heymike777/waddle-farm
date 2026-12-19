import { MathUtils } from 'three'

// Play one gesture per streak. Pickups can extend the hold, but never
// restart the lift or interrupt the return to the running pose.
export function harvestGesture() {
  const hold = 0.36
  const lower = 0.32
  let start = -Infinity
  let releaseAt = -Infinity
  let lastPickup = -Infinity
  return {
    collect(t) {
      if (t >= releaseAt + lower && t - lastPickup >= hold) {
        start = t
        releaseAt = t + hold
      } else if (t <= releaseAt) {
        releaseAt = Math.min(t + hold, start + 0.68)
      }
      lastPickup = t
    },
    amount(t) {
      return MathUtils.smoothstep(t - start, 0, 0.21) * (1 - MathUtils.smoothstep(t - releaseAt, 0, lower))
    },
  }
}
