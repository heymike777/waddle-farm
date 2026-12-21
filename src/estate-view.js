import { span } from './grounds.js'
import { offset, rowDepth, south } from './roads.js'

// The camera looks towards negative Z. A tall object on the near side
// projects above its footprint, so its crown can enter the frame first.
export function estateView(stage, focus, width, height, pitch) {
  const origin = offset(0, stage)
  const halfDepth = height / (2 * Math.sin(pitch))
  const x = origin.x + focus.x
  const z = origin.z + focus.z
  const rise = 1 / Math.tan(pitch)
  return {
    origin,
    left: x - width / 2,
    right: x + width / 2,
    far: z - halfDepth,
    near: z + halfDepth,
    rise,
  }
}

export function visibleZone(view, i, margin = 0) {
  const { x, z } = offset(0, i)
  const radius = span / 2 + 1.8 + margin
  // Rocks on the Carrot Valley shore extend east towards the workshop.
  const east = i === 0 ? 14 + margin : radius
  if (x + east < view.left || x - radius > view.right) return false
  // Include trees at the banks, the barn roof, windmill and tall worker loads.
  const back = south(i) ? -9.5 : -15.5
  return z + 10 + margin >= view.far && z + back - 5 * view.rise - margin <= view.near
}

// Preserve normal framing in the fields, following the player one-to-one
// on the bridge so switching the local origin never jolts the camera.
export function followDepth(z, crossing) {
  const blend = crossing ? Math.max(0, Math.min(1, (Math.abs(z) - 4) / (rowDepth / 2 - 5))) : 0
  return z * (0.63 + 0.37 * blend * blend * (3 - 2 * blend))
}
