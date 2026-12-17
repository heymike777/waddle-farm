import * as T from 'three'
import { bake } from './toys.js'
import { duck } from './duck.js'
import { bonk } from './bonk.js'

const preference = 'pocket-harvest.character'

// Render the same meshes that walk on the farm into transparent portrait cards.
function portraits(renderer, roster) {
  const size = 384
  const studio = new T.Scene()
  const camera = new T.OrthographicCamera(-1.37, 1.37, 1.37, -1.37, 0.1, 20)
  camera.position.set(0, 5.3, 8.7)
  camera.lookAt(0, 1.25, 0)
  const key = new T.DirectionalLight(0xfff3df, 2.52)
  key.position.set(-4, 7, 5)
  const rim = new T.DirectionalLight(0xffefb5, 2.2)
  rim.position.set(4, 4, -4)
  studio.add(key, rim, new T.HemisphereLight(0xfffaff, 0xffdbbb, 1.6))
  const target = new T.WebGLRenderTarget(size, size, { samples: 4, colorSpace: T.SRGBColorSpace })
  const pixels = new Uint8Array(size * size * 4)
  const alpha = renderer.getClearAlpha()
  renderer.setClearAlpha(0)
  for (const [id, hero] of Object.entries(roster)) {
    hero.animate(0, 0, 0, 0, 0)
    hero.root.rotation.y = id === 'duck' ? 0.36 : -0.44
    hero.sync()
    studio.add(hero.graphics)
    renderer.setRenderTarget(target)
    renderer.render(studio, camera)
    renderer.setRenderTarget(null)
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
    const canvas = document.querySelector('[data-character="' + id + '"] canvas')
    canvas.width = canvas.height = size
    canvas
      .getContext('2d')
      .putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), size, size), 0, 0)
    studio.remove(hero.graphics)
  }
  renderer.setClearAlpha(alpha)
  target.dispose()
}

export function characters(scene, renderer, stopMovement) {
  const roster = {}
  for (const [id, make] of Object.entries({ duck, bonk })) {
    const model = new T.Group()
    const hero = make(model)
    hero.graphics = new T.Group()
    hero.sync = bake(model, hero.graphics, true)
    roster[id] = hero
  }
  portraits(renderer, roster)
  for (const hero of Object.values(roster)) scene.add(hero.graphics)

  const settings = document.getElementById('settings')
  const choices = settings.querySelectorAll('[data-character]')
  const gear = document.getElementById('gear')
  let selected = 'duck'
  try {
    if (localStorage.getItem(preference) === 'bonk') selected = 'bonk'
  } catch {
    /* Storage may be disabled in private browsing. */
  }
  function select(id) {
    selected = id
    for (const choice of choices) {
      const on = choice.dataset.character === id
      choice.setAttribute('aria-pressed', String(on))
    }
    gear.dataset.current = id
  }
  function showSelected() {
    for (const [id, hero] of Object.entries(roster)) hero.graphics.visible = id === selected
  }
  select(selected)
  showSelected()
  settings.onclose = showSelected
  for (const button of choices)
    button.onclick = () => {
      select(button.dataset.character)
      try {
        localStorage.setItem(preference, selected)
      } catch {
        /* Keep this session's selection. */
      }
    }
  gear.onclick = () => {
    stopMovement()
    settings.showModal()
    settings.querySelector('[aria-pressed="true"]').focus({ preventScroll: true })
  }
  settings.onclick = (event) => {
    if (event.target === settings || event.target.closest('[data-dismiss]')) settings.close()
  }
  return {
    get current() {
      return roster[selected]
    },
    get paused() {
      return settings.open
    },
  }
}
