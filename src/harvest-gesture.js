import { MathUtils } from 'three'

// Play one gesture per streak. Pickups can extend the hold, but never
// restart the lift or interrupt the return to the running pose.
export function harvestGesture({ lift = 0.21, hold = 0.36, lower = 0.32, maxHold = 0.68 } = {}) {
  let start = -Infinity
  let releaseAt = -Infinity
  let lastPickup = -Infinity
  let effectStart = -Infinity
  return {
    collect(t) {
      // Allow a new burst of particles without snapping the limbs back.
      // In a dense row, give the current burst time to travel.
      if (t - lastPickup >= 0.21) effectStart = t
      if (t >= releaseAt + lower && t - lastPickup >= hold) {
        start = t
        releaseAt = t + hold
      } else if (t <= releaseAt) {
        releaseAt = Math.min(t + hold, start + maxHold)
      }
      lastPickup = t
    },
    amount(t) {
      return MathUtils.smoothstep(t - start, 0, lift) * (1 - MathUtils.smoothstep(t - releaseAt, 0, lower))
    },
    elapsed(t) {
      return t - start
    },
    effectTime(t) {
      return t - effectStart
    },
  }
}
