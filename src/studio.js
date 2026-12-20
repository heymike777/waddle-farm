import * as T from 'three'
import { bake, disposeModel } from './toys.js'
import { duck, loader } from './duck.js'
import { bonk } from './bonk.js'
import { jupiter } from './jupiter.js'
import { penguin } from './penguin.js'
import { phantom } from './phantom.js'
import { magicblock } from './magicblock.js'
import { orca } from './orca.js'
import { raydium } from './raydium.js'
import { claynosaurz } from './claynosaurz.js'
import { dogwifhat } from './dogwifhat.js'
import { simon } from './simon.js'
import { superteam } from './superteam.js'
import { kumekaTeam } from './kumeka-team.js'
import { ecosystemCall } from './ecosystem-call.js'
import { helius } from './helius.js'
import { okayBears } from './okay-bears.js'
import { smb } from './smb.js'
import { meteora } from './meteora.js'
import { solana } from './solana.js'
import { popcat } from './popcat.js'
import { valley, valleyDuck } from './valley.js'
import { accessory } from './accessories.js'

function model(build) {
  const tree = new T.Group()
  const actor = build(tree)
  actor.graphics = new T.Group()
  actor.sync = bake(tree, actor.graphics, true)
  if (actor.skin) actor.graphics.add(actor.skin)
  return actor
}
export function makeHero(id, look) {
  if (valley[id]) return model((tree) => valleyDuck(tree, id, look))
  if (id === 'pudgy-blue' || id === 'pudgy-pink' || id === 'pengu')
    return model((tree) => penguin(tree, id, look))
  return model((tree) =>
    ({
      duck,
      loader,
      bonk,
      jupiter,
      phantom,
      popcat,
      solana,
      helius,
      magicblock,
      orca,
      raydium,
      'ecosystem-call': ecosystemCall,
      claynosaurz,
      dogwifhat,
      'kumeka-team': kumekaTeam,
      simon,
      superteam,
      'honey-bear': okayBears,
      'banana-scout': smb,
      meteora,
    })[id](tree, look),
  )
}

// Reuse the game's WebGL context. Only the fitting room runs while the farm is paused.
export function studio(renderer, canvas, cardSize = 192) {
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
  function draw(actor, output, size, span, center, tilt = 0.42, aspect = 1) {
    const height = size * aspect
    camera.top = aspect
    camera.bottom = -aspect
    camera.zoom = 2 / span
    camera.position.set(0, center + tilt * 9, 9)
    camera.lookAt(0, center, 0)
    camera.updateProjectionMatrix()
    if (size !== target.width || height !== target.height) {
      target.setSize(size, height)
      pixels = new Uint8Array(size * height * 4)
    }
    if (output.width !== size || output.height !== height) {
      output.width = size
      output.height = height
    }
    actor.sync()
    scene.add(actor.graphics)
    const alpha = renderer.getClearAlpha()
    renderer.setClearAlpha(0)
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    renderer.setClearAlpha(alpha)
    renderer.readRenderTargetPixels(target, 0, 0, size, height, pixels)
    output
      .getContext('2d')
      .putImageData(new ImageData(new Uint8ClampedArray(pixels.buffer), size, height), 0, 0)
    scene.remove(actor.graphics)
  }

  const thumbs = new Map()
  function thumbnail(slot, id) {
    if (thumbs.has(id)) return thumbs.get(id)
    const output = document.createElement('canvas')
    if (slot === 'characters') {
      const hero = makeHero(id)
      const portraitSize = cardSize >= 512 ? 512 : 216
      if (id === 'popcat' || id === 'solana') hero.collect(-0.09)
      hero.animate(0, 0, 0, 0, 0)
      // Center the full silhouettes, including the tails.
      if (id === 'banana-scout') hero.base.position.x = 0.19
      if (id === 'jupiter') hero.base.position.x = 0.192
      if (id === 'bonk') hero.base.position.x = -0.115
      hero.root.rotation.y = id === 'bonk' ? -0.4 : 0.32
      if (id === 'simon' || id === 'honey-bear') draw(hero, output, portraitSize, 2.85, 1.49, 0.35, 1.25)
      else if (id === 'banana-scout') draw(hero, output, portraitSize, 2.92, 1.481, 0.37, 1.25)
      else if (id === 'superteam') draw(hero, output, portraitSize, 2.71, 1.476, 0.37, 1.25)
      else if (id === 'kumeka-team') draw(hero, output, portraitSize, 2.64, 1.414, 0.37, 1.25)
      else if (id === 'meteora') draw(hero, output, portraitSize, 2.85, 1.47, 0.37, 1.25)
      else if (id === 'raydium') draw(hero, output, portraitSize, 2.92, 1.413, 0.36, 1.25)
      else if (
        id === 'magicblock' ||
        id === 'orca' ||
        id === 'ecosystem-call' ||
        id === 'claynosaurz' ||
        id === 'dogwifhat'
      )
        draw(hero, output, portraitSize, 2.56, 1.494, 0.39, 1.25)
      else if (valley[id]) {
        hero.root.rotation.y = id === 'oracle' ? 0.16 : 0.245
        draw(hero, output, portraitSize, id === 'oracle' ? 2.63 : 2.24, 1.34, 0.4, 1.25)
      } else draw(hero, output, portraitSize, id === 'jupiter' ? 2.61 : 2.32, 1.275, 0.42, 1.25)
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
        id === 'exchange'
          ? [1.223, 0, 0.173]
          : id === 'rainbow'
            ? [2.55, 0.14, 0.63]
            : id === 'crown'
              ? [1.32, 0.19, 0.38]
              : framing[slot]
      draw(item, output, cardSize, ...config)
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
    if (preview.collect && now >= preview.nextPop) {
      preview.collect(now / 1000)
      preview.nextPop = now + 2400
    }
    preview.animate(now / 1000, 0, 0, 0, 0)
    const tall = preview.tall
    draw(preview, canvas, 448, tall ? 3.77 : preview.span, tall ? 1.532 : 1.34, tall ? 0.34 : 0.42)
  }
  function show(id, look) {
    if (preview) disposeModel(preview.graphics)
    preview = makeHero(id, look)
    preview.nextPop = 0
    preview.span = id === 'pengu' || id === 'jupiter' || id === 'helius' ? 3.74 : 3.38
    preview.tall =
      id === 'magicblock' ||
      id === 'orca' ||
      id === 'raydium' ||
      id === 'ecosystem-call' ||
      id === 'claynosaurz' ||
      id === 'dogwifhat' ||
      id === 'kumeka-team' ||
      id === 'superteam' ||
      id === 'simon' ||
      id === 'honey-bear' ||
      id === 'banana-scout' ||
      id === 'meteora' ||
      (valley[id] && look.hats !== 'none') ||
      (id !== 'duck' && ['crown', 'wizard', 'beanie', 'sprout'].includes(look.hats))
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
    landscape(build, { size = 864, span = 13, center = 1.05, tilt = 0.48, aspect = 0.4375 } = {}) {
      const output = document.createElement('canvas')
      const actor = model((tree) => {
        build(tree)
        return {}
      })
      draw(actor, output, size, span, center, tilt, aspect)
      disposeModel(actor.graphics)
      output.setAttribute('aria-hidden', 'true')
      return output
    },
    thumbnail,
    show,
    stop,
    face,
    rotate: (direction) => {
      goal += (direction * Math.PI) / 3
    },
  }
}
