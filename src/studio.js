import * as T from 'three'
import { bake, disposeModel } from './toys.js'
import { duck } from './duck.js'
import { bonk } from './bonk.js'
import { accessory } from './accessories.js'

function model(build) {
  const tree = new T.Group()
  const actor = build(tree)
  actor.graphics = new T.Group()
  actor.sync = bake(tree, actor.graphics, true)
  return actor
}
export function makeHero(id, look) {
  return model((tree) => ({ duck, bonk })[id](tree, look))
}

// Reuse the game's WebGL context. Only the fitting room runs while the farm is paused.
export function studio(renderer, canvas) {
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
  const key = new T.DirectionalLight(0xfff3df, 2.52)
  key.position.set(-4, 7, 5)
  const rim = new T.DirectionalLight(0xffefb5, 2.2)
  rim.position.set(4, 4, -4)
  scene.add(key, rim, new T.HemisphereLight(0xfffaff, 0xffdbbb, 1.6))
  const target = new T.WebGLRenderTarget(1, 1, { samples: 4, colorSpace: T.SRGBColorSpace })
  let pixels,
    frame,
    preview,
    last = 0,
    angle = 0.32,
    goal = angle
  function draw(actor, output, size, span, center, tilt = 0.42) {
    camera.zoom = 2 / span
    camera.position.set(0, center + tilt * 9, 9)
    camera.lookAt(0, center, 0)
    camera.updateProjectionMatrix()
    if (size !== target.width) {
      target.setSize(size, size)
      pixels = new Uint8Array(size * size * 4)
    }
    if (output.width !== size) output.width = output.height = size
    actor.sync()
    scene.add(actor.graphics)
    const alpha = renderer.getClearAlpha()
    renderer.setClearAlpha(0)
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.setClearAlpha(alpha)
    renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels)
    output
      .getContext('2d')
      .putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), size, size), 0, 0)
    scene.remove(actor.graphics)
  }

  const thumbs = new Map()
  function thumbnail(slot, id) {
    if (thumbs.has(id)) return thumbs.get(id)
    const output = document.createElement('canvas')
    if (slot === 'characters') {
      const hero = makeHero(id)
      hero.animate(0, 0, 0, 0, 0)
      hero.root.rotation.y = id === 'duck' ? 0.32 : -0.4
      draw(hero, output, 216, 2.8, 1.23)
      disposeModel(hero.graphics)
    } else {
      const item = model((tree) => {
        const update = accessory(tree, id)
        update?.(0.45)
        // Exaggerate individual particles so they remain legible on a small card.
        if (id === 'spark' || id === 'wings') {
          for (const particle of tree.children) {
            particle.position.multiplyScalar(0.8)
            particle.scale.multiplyScalar(2.35)
          }
        }
        tree.rotation.y = slot === 'backpacks' ? Math.PI - 0.46 : 0.36
        return {}
      })
      const framing = {
        hats: [1.79, 0.215, 0.37],
        backpacks: [1.57, 0, 0.32],
        glasses: [1.51, 0, 0.26],
        effects: [2.55, 0.91, 0.19],
      }
      const config =
        id === 'rainbow' ? [2.55, 0.14, 0.63] : id === 'crown' ? [1.32, 0.19, 0.38] : framing[slot]
      draw(item, output, 192, ...config)
      disposeModel(item.graphics)
    }
    output.setAttribute('aria-hidden', 'true')
    thumbs.set(id, output)
    return output
  }
  function tick(now) {
    frame = requestAnimationFrame(tick)
    if (now - last < 32) return
    last = now
    angle += (goal - angle) * 0.26
    preview.root.rotation.y = angle
    preview.animate(now / 1000, 0, 0, 0, 0)
    const tall = preview.tall
    draw(preview, canvas, 448, tall ? 3.77 : 3.38, tall ? 1.532 : 1.34, tall ? 0.34 : 0.42)
  }
  function show(id, look) {
    if (preview) disposeModel(preview.graphics)
    preview = makeHero(id, look)
    preview.tall = id === 'bonk' && ['crown', 'wizard', 'beanie', 'sprout'].includes(look.hats)
    if (!frame) frame = requestAnimationFrame(tick)
  }
  function stop() {
    cancelAnimationFrame(frame)
    frame = null
    if (preview) disposeModel(preview.graphics)
    preview = null
    target.dispose()
  }
  let x
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    x = e.clientX
    goal = angle
  }
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return
    goal += ((e.clientX - x) * 6) / canvas.clientWidth
    angle = goal
    x = e.clientX
  }
  function face(back) {
    const targetAngle = back ? Math.PI - 0.54 : 0.32
    goal = targetAngle + Math.round((angle - targetAngle) / (2 * Math.PI)) * 2 * Math.PI
  }
  return {
    thumbnail,
    show,
    stop,
    face,
    rotate: (direction) => {
      goal += (direction * Math.PI) / 3
    },
  }
}
