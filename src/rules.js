export const bed = { x: -2.122, z: -5.57, angle: 0.607 }
export const sale = { x: 1.16, z: 4.74 }
export const speedLimit = 6.25
export const harvestRadius = 1.38
export const saleRadius = 1.34
// Seconds from harvest to maturity. A hired farmhand increases growth speed by 25%.
export const regrow = { carrot: 25, potato: 30, wheat: 25, grass: 20, apple: 30 }
export const gardenDelayMs = (potatoes, worker) =>
  (potatoes ? regrow.potato : regrow.carrot) * (worker ? 800 : 1000)
export const harvestDelay = 0.108
export const throwDelay = 0.146
export const levelFor = (sales) => 1 + Math.floor(sales / 3)
export const capacityFor = (sales) => Math.min(10, 4 + 2 * (levelFor(sales) - 1))

export function plotAt(index) {
  const x = (Math.floor(index / 4) - 2) * 0.845
  const z = ((index % 4) - 1.5) * 0.823
  return {
    x: bed.x + Math.cos(bed.angle) * x + Math.sin(bed.angle) * z,
    z: bed.z - Math.sin(bed.angle) * x + Math.cos(bed.angle) * z,
  }
}
