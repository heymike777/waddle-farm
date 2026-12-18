import { Box3, Matrix4, Vector3 } from 'three'
import { barn, windmill, tree } from './farm.js'
import { group } from './toys.js'
import { carrot, potato } from './animals.js'
import { grain, landmark } from './chapter-art.js'
import { oven } from './oven.js'
import { accessory } from './accessories.js'
import { truckModel } from './truck-art.js'
import { bounds, places, crossings, workshop } from './map-layout.js'
import { laneZ, span } from './grounds.js'
import { rowDepth, bridgeX, adjacent } from './roads.js'
import { unlocked } from './estate.js'
import { dock } from './truck.js'

// Photograph the game models together in one pass. Each square in the sheet
// holds one landmark, framed in camera space without its ground shadow.
export function mapStamps(roster) {
  const tilt = 0.52
  const view = new Matrix4().makeRotationX(Math.atan(tilt))
  const sheet = roster.landscape(
    (root) => {
      const models = [
        carrot,
        potato,
        (g) => landmark(g, 2),
        (g) => landmark(g, 3),
        (g) => windmill(g, 0, 0),
        (g) => landmark(g, 5),
        (g) => oven(g, { x: 0, z: 0 }),
        (g) => landmark(g, 7),
        (g) => landmark(g, 8),
        (g) => landmark(g, 9),
        (g) => barn(g, 0, 0),
        (g) => tree(g, 0, 0, 1),
        (g) => tree(g, 0, 0, 1, true),
        (g) => truckModel(g),
        (g) => accessory(g, 'orbit'),
        (g) => grain(g, false),
      ]
      models.forEach((build, i) => {
        const tile = group(root)
        const model = group(tile)
        build(model)
        model.rotation.y = [2, 3, 5, 8].includes(i) ? -0.5 : i === 14 ? Math.PI - 0.28 : -0.14
        model.updateMatrixWorld()
        const box = new Box3()
        model.traverse((o) => {
          if (!o.shape) return
          if (o.alpha !== undefined) {
            o.shape = null
            return
          }
          if (!o.shape.boundingBox) o.shape.computeBoundingBox()
          box.union(o.shape.boundingBox.clone().applyMatrix4(view.clone().multiply(o.matrixWorld)))
        })
        const size = box.getSize(new Vector3())
        const center = box.getCenter(new Vector3())
        const scale = 2.92 / Math.max(size.x, size.y)
        tile.scale.setScalar(scale)
        tile.position.set(
          ((i % 4) - 1.5) * 3 - center.x * scale,
          ((1.5 - Math.floor(i / 4)) * 3 - center.y * scale) * Math.hypot(1, tilt),
          0,
        )
      })
    },
    { size: 768, span: 12, tilt, aspect: 1, center: 0 },
  )
  const atlas = document.createElement('canvas')
  atlas.width = atlas.height = sheet.width
  const c = atlas.getContext('2d')
  c.translate(0, atlas.height)
  c.scale(1, -1)
  c.drawImage(sheet, 0, 0)
  return atlas
}

export function paintMap(canvas, atlas, state) {
  const c = canvas.getContext('2d')
  const scale = canvas.width / bounds.width
  c.setTransform(scale, 0, 0, scale, -bounds.x * scale, -bounds.z * scale)
  const stamp = (id, x, z, w) => {
    const size = atlas.width / 4
    c.drawImage(atlas, (id % 4) * size, Math.floor(id / 4) * size, size, size, x - w / 2, z - w / 2, w, w)
  }
  function patch(color, x, z, w, h, r = 0) {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x - w / 2, z - h / 2, w, h, r)
    c.fill()
  }
  function feature(id, x, z, w) {
    patch('#455f2138', x + 0.12, z + w * 0.32, w * 0.83, w * 0.21, 1)
    stamp(id, x, z, w)
  }
  const sea = c.createLinearGradient(0, -14, 0, 36)
  sea.addColorStop(0, '#2cbcf2')
  sea.addColorStop(0.5, '#35d9e7')
  sea.addColorStop(1, '#23a7e4')
  patch(sea, -23, 11, 100, 50)
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 680; i++)
    patch('#c7ffff6b', random() * 100 - 73, random() * 50 - 14, random() * 2 + 0.25, 0.12, 0.1)
  function coast(x, z, w, h, r) {
    for (const [margin, depth, color] of [
      [2.3, 0, '#77f9edaa'],
      [1.4, 0.36, '#dc893b'],
      [1.35, 0, '#ffda79'],
      [0.4, 0, '#e1fb63'],
      [0, 0, '#a8de42'],
    ])
      patch(color, x, z + depth, w + margin, h + margin, r)
  }
  function pier(x, z, w, h) {
    patch('#874828', x, z + 0.13, w + 0.18, h + 0.18, 0.16)
    const n = Math.ceil(Math.max(w, h) / 0.55)
    for (let i = 0; i < n; i++) {
      const d = (i + 0.5) / n - 0.5
      patch(
        i % 2 ? '#f2923e' : '#ffb354',
        x + (w > h ? w * d : 0),
        z + (w > h ? 0 : h * d),
        w > h ? w / n : w,
        w > h ? h : h / n,
        0.08,
      )
    }
    for (const a of [-1, 1])
      for (const b of [-1, 1]) patch('#ffdb89', x + a * w * 0.44, z + b * h * 0.44, 0.38, 0.38, 0.2)
  }
  const paths = crossings(state)
  const west = -span * 4
  for (const z of [0, rowDepth]) coast(west / 2, z, 5 * span, 17.4, 4)
  for (const x of paths) pier(x, rowDepth / 2, 2.4, 6.6)
  coast(workshop.x, laneZ, 6, 7.2, 3)
  coast(dock.x, laneZ, 7.7, 9, 2.7)
  pier(8.7, laneZ, 4.5, 2)
  pier(16.15, laneZ, 2.55, 1.8)
  feature(14, workshop.x, -0.65, 5.3)
  feature(13, dock.x, -0.4, 7)
  patch('#ac66de', dock.x, dock.z + 0.44, 3.8, 1.14, 0.45)

  for (const { id, x, z } of places) {
    if (typeof id !== 'number') continue
    const autumn = [1, 4, 8].includes(id)
    const open = unlocked(state, id)
    const treeId = autumn ? 12 : 11
    c.save()
    c.translate(x, z)
    if (autumn) patch('#ffbf4366', 0, 0, span, 17, 3)
    for (let i = 0; i < 95; i++)
      patch(
        i % 2 ? '#fbff9080' : '#6aa72c80',
        random() * 14 - 7,
        random() * 16 - 8,
        0.12 + random() * 0.32,
        0.14,
        0.1,
      )
    const road = (xx, zz, w, h) => {
      patch('#e7a64d', xx, zz, w, h + 0.36, 0.6)
      patch('#ffdb8d', xx, zz, w, h, 0.6)
    }
    const left = unlocked(state, adjacent(id, false)) ? -span / 2 - 0.1 : bridgeX
    const right = id === 0 ? 7 : unlocked(state, adjacent(id, true)) ? span / 2 + 0.1 : 4.7
    if (paths.includes(x + bridgeX)) road(bridgeX, z ? -3.8 : 3.8, 1.72, 9.3)
    road((right + left) / 2, laneZ, right - left, 1.95)
    for (const [a, b, size] of [
      [-5.8, -6.8, 4.7],
      [-4.45, -7.95, 3.7],
      [5.65, -7.6, 4.55],
      [6.36, -5.3, 3.3],
      [5.75, 5.55, 4.25],
      [4.35, 6.3, 3.1],
      [-3.72, 6.5, 2.63],
    ])
      feature(treeId, a, b, size)
    if ([0, 1, 8].includes(id)) {
      feature(id === 0 ? 10 : id === 1 ? 4 : 8, 2.5, -4.18, 7.2)
      patch('#ec9941', -3.1, -3.7, 5.4, 4.84, 0.58)
      patch('#994c28', -3.1, -3.7, 5, 4.42, 0.45)
      for (let j = 0; j < 3; j++)
        for (let k = 0; k < 2; k++) stamp(id === 8 ? 15 : id, -4.6 + j * 1.52, -5.2 + k * 2, 2.15)
    } else {
      feature(id, -0.9, -4.55, 8.35)
      if ([2, 3, 5, 7].includes(id)) feature(id, 3.55, -2.86, 4.85)
      else feature(11, 3.92, -3.5, 3.7)
    }
    for (const a of [-4.75, 3.22]) {
      patch('#ae631d', a, 2.8, 2.85, 0.42, 0.1)
      for (const d of [-1, 0, 1]) patch('#ffe099', a + 1.23 * d, 2.6, 0.35, 1.1, 0.1)
    }
    if (!open) patch('#184a62a8', 0, 0, span - 0.14, 17.55, 1.8)
    c.restore()
  }
}
