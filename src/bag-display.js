import { bagOrder, grass, potatoes } from './backpack.js'
import { layerSize, layerLimit } from './cargo.js'
import { icons, labels } from './chapter.js'
import { feedBundle, goods } from './chapter-art.js'
import { carton, woolBundle } from './coop-art.js'

const symbols = [...icons, '🥔', '🌿']
const names = [...labels, 'Potatoes', 'Grass']

export function showBag(info, counts, limit, frontier) {
  const ids = bagOrder.filter((id) => counts[id])
  if (!ids.length) {
    ids.push(1)
    if (frontier >= 1) ids.push(potatoes)
  }
  info.classList.toggle('mixed', ids.length >= 3)
  info.classList.toggle('packed', ids.length > 4)
  info.classList.toggle(
    'full',
    ids.some((id) => counts[id] >= limit),
  )
  info.setAttribute(
    'aria-label',
    'Backpack · ' + ids.map((id) => names[id] + ' ' + counts[id] + ' of ' + limit).join(', '),
  )
  info.replaceChildren(ids.length > 4 ? '🎒 ' + limit + ' each ' : '🎒 ')
  ids.forEach((id, i) => {
    const item = document.createElement('span')
    item.classList.toggle('full', counts[id] >= limit)
    const cap = document.createElement('span')
    cap.textContent = '/' + limit
    item.append(symbols[id] + ' ' + counts[id], cap)
    if (i) info.append('  ')
    info.append(item)
  })
}

// These models belong to the player. A district can be unloaded without
// destroying anything carried from it. Garden crops have their own flight pool.
export function cargoModels(parent) {
  function model(id) {
    if (id === 2) return carton(parent)
    if (id === 3) return woolBundle(parent)
    return { base: id === 0 || id === grass ? feedBundle(parent, id === grass) : goods(parent, id) }
  }
  const pool = new Map()
  for (const id of bagOrder) {
    if (id !== 1 && id !== potatoes)
      pool.set(
        id,
        Array.from({ length: layerLimit(id) }, () => model(id)),
      )
  }
  let visibleEggs = 0
  function draw(items, counts, links, scale) {
    visibleEggs = 0
    for (const [id, models] of pool) {
      const first = items.indexOf(id)
      models.forEach(({ base, fill }, j) => {
        if (first < 0 || items[first + j] !== id) {
          base.position.y = -60
          return
        }
        const link = links[first + j]
        const remaining = counts[id] - j * layerSize(id)
        fill?.(remaining)
        if (id === 2) visibleEggs += Math.min(remaining, layerSize(id))
        base.position.copy(link.position)
        base.rotation.set(link.pitch, 0, link.tilt)
        base.scale.setScalar(id >= 4 && id <= 11 ? scale * 1.28 : scale)
      })
    }
  }
  // Snapshot the occupied slots before the next frame repacks a mixed bag.
  function eggAt(offset) {
    const index = visibleEggs - 1 - offset
    return pool.get(2)[Math.floor(index / layerSize(2))]?.eggs[index % layerSize(2)]
  }
  return { draw, eggAt }
}
