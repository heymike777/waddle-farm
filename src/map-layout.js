import { route, unlocked } from './estate.js'
import { across, bridgeX, offset, south } from './roads.js'
import { dock } from './truck.js'
import { laneZ, workshopX, workshopStart, dockStart } from './grounds.js'

// Map coordinates are in world units, relative to Carrot Valley. Positive Z is down.
export const bounds = { x: -73, z: -14, width: 100, height: 50 }
export const workshop = { x: workshopX, z: laneZ }
export const places = [
  ...route.map((id) => ({ id, ...offset(0, id) })),
  { id: 'shop', ...workshop },
  { id: 'dock', ...dock },
]
export function location(stage, point) {
  const origin = offset(0, stage)
  const id = stage !== 0 || point.x <= workshopStart ? stage : point.x > dockStart ? 'dock' : 'shop'
  return { id, x: origin.x + point.x, z: origin.z + point.z }
}
export function crossings(state) {
  return places
    .filter(({ id }) => typeof id === 'number' && !south(id) && unlocked(state, across(id)))
    .map(({ x }) => x + bridgeX)
}
