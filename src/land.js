import { group, box, ring, shade, cyl } from './toys.js'
import { neighbour, landPad, landCost } from './estate.js'
import { farms } from './chapter.js'
import { island } from './island.js'

// The western edge of the playable road moves when a plot is purchased.
export function landPlatform(parent) {
  const base = group(parent, landPad.x, -60, landPad.z)
  shade(base, 0, 0, 2.45, 2.12)
  box(base, 0x87401d, 0, 0.05, 0, 1.88, 0.2, 1.65, 0.1)
  box(base, 0xffcb43, 0, 0.15, 0, 1.84, 0.14, 1.61, 0.07)
  box(base, 0x209180, 0, 0.21, 0, 1.68, 0.09, 1.45)
  for (const side of [-1, 1]) {
    for (let i = -2; i <= 2; i++) box(base, 0xfffce0, i * 0.298, 0.26, side * 0.608, 0.2, 0.02, 0.048)
    for (let i = -1; i <= 1; i++) box(base, 0xfffce0, side * 0.73, 0.26, i * 0.32, 0.048, 0.02, 0.195)
  }
  const lock = group(base)
  ring(lock, 0x823820, 0, 0.26, 0, 0.22, 0.076).rotation.x = 0
  ring(lock, 0xffed94, 0, 0.26, 0.04, 0.22, 0.067).rotation.x = 0
  box(lock, 0xe28113, 0, 0, 0, 0.75, 0.56, 0.27, 0.11)
  box(lock, 0xffcd28, 0, 0.037, 0.04, 0.74, 0.5, 0.26, 0.098)
  cyl(lock, 0x793f18, 0, 0.093, 0.173, 0.087, 0.024).rotation.x = Math.PI / 2
  box(lock, 0x793f18, 0, -0.013, 0.177, 0.09, 0.18, 0.018)
  return { base, lock }
}

export function landMarker(roster, walk) {
  const button = document.getElementById('land-pad')
  const left = document.getElementById('land-left')
  button.onclick = walk
  let preview, shown
  return (state, visible, x, y, charging) => {
    button.hidden = !visible
    if (!visible) return
    const next = neighbour(state.active)
    if (preview !== next) {
      preview = next
      shown = undefined
      document.getElementById('land-name').textContent = farms[next]
      document
        .getElementById('land-art')
        .replaceChildren(roster.landscape((tree) => island(tree, false, next), { size: 288, aspect: 0.5 }))
    }
    if (shown !== state.paid) {
      shown = state.paid
      const amount = (landCost(next) - shown).toLocaleString('en-US')
      left.textContent = amount + (shown ? ' left' : '')
      button.style.setProperty('--paid', (100 * shown) / landCost(next) + '%')
      button.setAttribute(
        'aria-label',
        'Walk to the ' + farms[next] + ' platform · ' + amount + ' coins left',
      )
    }
    button.classList.toggle('charging', charging)
    button.classList.toggle('edge', x < button.offsetWidth / 2 + 8)
    button.style.left = x + 'px'
    button.style.top = y + 'px'
  }
}
