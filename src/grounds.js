// Only scenery and the lane between farms use the full width. Crop, sale
// and upgrade coordinates stay local to each farm, just as on the rollup.
export const workshopX = 12.9, workshopStart = 5.28, dockStart = 15.58
export const span = 15.6
export const verge = span / 2 - 0.94
export const laneZ = 0.34
export const laneHalfWidth = 1.32
export const shore = (z) => 7.31 + 0.578 * z + 0.145 * Math.sin(z * 1.6)

export function farmBounds(p, oldX, stage, westOpen, eastOpen = stage > 0, bridgeOpen = false) {
  // The workshop handles the bridge and island on Carrot Valley's east side.

  if (oldX < -verge || (eastOpen && oldX > verge))
    p.z = Math.max(laneZ - laneHalfWidth, Math.min(laneZ + laneHalfWidth, p.z))
  const onRoad = Math.abs(p.z - laneZ) <= laneHalfWidth + 1e-6
  const crossing = span / 2 + 0.01
  p.x = Math.max(p.x, westOpen && onRoad ? -crossing : -verge)
  if (stage > 0) p.x = Math.min(p.x, eastOpen && onRoad ? crossing : verge)
  // Open the southern meadow, tapering back before the customer queue.
  const south = Math.max(5.87, Math.min(8.15, 6.65 - 0.82 * p.x))
  if (!bridgeOpen || Math.abs(p.x + 5.95) > 0.75) p.z = Math.max(-8.65, Math.min(south, p.z))
}
