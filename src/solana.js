import { MathUtils } from 'three'
import { accessory, dress } from './accessories.js'
import { ball, box, cyl, group, line, ring, shade } from './toys.js'

const sides = [-1, 1]
const ink = 0x141630
const violet = 0x8647fa
const mint = 0x14f1b1
const pearl = 0xdfedff

function led(node) {
  node.finish = 'aether'
  return node
}

function helmet(head, bare) {
  box(head, violet, 0, 0, 0, 1.38, 1.033, 1.098, 0.427).finish = 'aurora'
  box(head, 0x0d1029, 0, -0.02, 0.373, 1.268, 0.843, 0.485, 0.237).finish = 'display'
  const eyes = sides.map((s) => {
    const ear = group(head, 0.663 * s, -0.023, 0)
    ear.rotation.z = (-s * Math.PI) / 2
    cyl(ear, ink, 0, 0, 0, 0.253, 0.159)
    led(cyl(ear, mint, 0, 0.086, 0, 0.228, 0.034))
    cyl(ear, violet, 0, 0.134, 0, 0.225, 0.072, 0.875)
    ball(ear, pearl, 0, 0.163, 0, 0.278, 0.068, 0.278)
    const eye = group(head, s * 0.268, 0.018, 0.618)
    const pupil = group(eye)
    led(box(pupil, 0x4effda, 0, 0, 0, 0.132, 0.245, 0.073, 0.036))
    led(ball(pupil, 0xe9fffa, -0.016, 0.062, 0.034, 0.065, 0.068, 0.011))
    const happy = group(eye)
    led(
      line(
        happy,
        mint,
        [
          [-0.094, -0.025, 0],
          [0, 0.055, 0],
          [0.094, -0.025, 0],
        ],
        0.028,
      ),
    )
    for (const j of sides) led(ball(happy, mint, j * 0.094, -0.025, 0, 0.056))
    const blush = led(ball(head, 0xff81c4, 0.364 * s, -0.147, 0.618, 0.153, 0.055, 0.025))
    blush.rotation.y = 0.15 * s
    return { pupil, happy }
  })
  led(
    line(
      head,
      0x85fff0,
      [
        [-0.091, -0.091, 0.62],
        [0, -0.137, 0.62],
        [0.091, -0.091, 0.62],
      ],
      0.018,
    ),
  )
  for (const s of sides) led(ball(head, 0x85fff0, s * 0.091, -0.091, 0.62, 0.036))
  const stem = group(head, 0, 0.506, 0)
  if (bare) {
    cyl(head, ink, 0, 0.505, 0, 0.138, 0.069, 0.86)
    led(ring(head, mint, 0, 0.543, 0, 0.092, 0.014))
    cyl(stem, ink, 0, 0.115, 0, 0.029, 0.182)
    for (const s of sides) {
      const leaf = group(stem, s * 0.115, 0.22 + 0.024 * s, 0)
      leaf.rotation.z = s * (0.555 + 0.153 * s)
      ball(leaf, s === 1 ? mint : 0x48ceff, 0, 0, 0, s === 1 ? 0.403 : 0.326, 0.171, 0.12).finish = 'gloss'
      ball(leaf, 0xccfff5, 0, 0.006, 0.056, 0.19, 0.021, 0.014)
    }
  }
  return (t, step, joy) => {
    const blink = 1 - 0.94 * Math.max(0, Math.sin(t * 2.35)) ** 360
    for (const { pupil, happy } of eyes) {
      const size = Math.max(0.001, 1 - joy)
      pupil.scale.set(size, blink * size, size)
      happy.scale.setScalar(Math.max(0.001, joy))
    }
    stem.rotation.z = 0.18 * Math.sin(t * 3.1) + 0.4 * step
    stem.scale.y = 1 + 0.34 * joy
  }
}

function badge(body) {
  const panel = group(body, 0, 0.874, 0.399)
  panel.rotation.x = -0.254
  box(panel, ink, 0, 0, 0, 0.674, 0.603, 0.154, 0.076)
  return [0xaf48ff, 0x4aa6ff, mint].map((color, i) => {
    const stripe = group(panel, 0, (i - 1) * 0.141, 0.086)
    const flash = group(stripe, 0, 0, 0.005)
    for (const layer of [stripe, flash]) {
      const bar = led(box(layer, layer === stripe ? color : 0xe9fffa, 0, 0, 0, 0.374, 0.093, 0.024, 0.011))
      // Shear the rounded ends, keeping the long edges horizontal.
      bar.matrixAutoUpdate = false
      bar.updateMatrix()
      bar.matrix.elements[4] = (i === 1 ? -1 : 1) * bar.scale.y
    }
    stripe.flash = flash
    return stripe
  })
}

export function solana(parent, look) {
  return solanaBot(parent, look, 'solana', (head, bare) => ({ pose: helmet(head, bare) }))
}

export function solanaBot(parent, look = { hats: 'none', backpacks: 'crate' }, character, customize) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.1, 1.43, 0.014, 0.53)
  ball(body, ink, 0, 0.757, 0, 0.936, 0.862, 0.801)
  box(body, violet, 0, 0.902, 0, 0.959, 0.893, 0.824, 0.266).finish = 'aurora'
  const stripes = badge(body)
  const head = group(body, 0, 1.815, 0.049)
  const arms = sides.map((s) => {
    const shoulder = group(body, 0.487 * s, 1.098, 0.105)
    ball(shoulder, ink, 0, -0.15, 0, 0.233, 0.56, 0.232)
    ball(shoulder, pearl, 0, -0.041, 0, 0.323, 0.328, 0.318)
    cyl(shoulder, ink, 0, -0.306, 0, 0.155, 0.142)
    led(ring(shoulder, mint, 0, -0.294, 0, 0.151, 0.017))
    ball(shoulder, violet, 0, -0.466, 0.016, 0.337, 0.355, 0.356).finish = 'gloss'
    ball(shoulder, 0xb397ff, -s * 0.124, -0.434, 0.115, 0.147, 0.182, 0.163)
    return { shoulder }
  })
  const { pose, ...details } = customize(head, !look.hats || look.hats === 'none', arms)
  const feet = sides.map((s) => {
    const hip = group(root, 0.228 * s, 0.582, 0)
    const piston = cyl(hip, ink, 0, -0.2, 0, 0.124, 0.411)
    const foot = group(hip)
    box(foot, ink, 0, -0.094, 0.044, 0.38, 0.122, 0.513, 0.06)
    led(box(foot, mint, 0, -0.061, 0.044, 0.387, 0.047, 0.518, 0.023))
    box(foot, pearl, 0, 0.026, 0.044, 0.401, 0.207, 0.538, 0.103)
    return { hip, foot, piston }
  })
  const harness = group(body, 0, 0.991, -0.692)
  harness.scale.setScalar(0.91)
  if (look.backpacks !== 'none') box(harness, ink, 0, 0, 0.299, 0.584, 0.411, 0.21)
  const pack = accessory(harness, look.backpacks)
  const rack = group(body, 0, 1.581, -0.89)
  const wear = dress(root, head, look, character)
  let pickup = -Infinity
  return {
    base,
    root,
    ...details,
    rack,
    feet,
    arms,
    harness,
    stripes,
    collect(t) {
      pickup = t
    },
    animate(t, phase, motion, jump, turn) {
      const dt = t - pickup
      const joy = MathUtils.smoothstep(dt, 0, 0.075) * (1 - MathUtils.smoothstep(dt, 0.31, 0.462))
      stripes.forEach((stripe, i) => {
        const pulse = Math.sin(Math.PI * MathUtils.clamp((dt - 0.092 * i) / 0.217, 0, 1))
        stripe.scale.set(1 + 0.315 * pulse, 1 + 0.285 * pulse, 1)
        stripe.flash.scale.setScalar(Math.max(0.001, pulse * 0.94))
      })
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const idle = Math.sin(3 * t)
      const rise = jump + 0.083 * pass ** 2 + 0.015 * idle
      const roll = 0.061 * pass - 0.117 * turn + 0.018 * Math.sin(1.7 * t)
      const lean = 0.122 * motion
      body.position.set(0.67 * roll, rise, -0.67 * lean)
      body.rotation.set(lean, -0.105 * step, roll, 'YXZ')
      head.rotation.set(
        -0.355 - 0.094 * motion + 0.021 * idle - 0.079 * joy,
        0.204 * turn + 0.091 * Math.sin(1.66 * t),
        -0.42 * roll + 0.081 * joy,
        'YXZ',
      )
      for (const [i, s] of sides.entries()) {
        arms[i].shoulder.rotation.set(
          s * 0.86 * step - 0.291 - 0.058 * idle,
          0,
          s * (0.215 + 0.295 * motion + 0.19 * joy + 3.18 * jump),
          'ZXY',
        )
        const { hip, foot, piston } = feet[i]
        hip.position.y = 0.582 + rise
        const lift = Math.max(0, s * pass)
        const height = hip.position.y - (0.155 + jump + 0.269 * lift)
        const reach = s * (0.056 * (1 - motion) + 0.416 * step)
        const angle = Math.atan2(reach, height)
        hip.rotation.x = -angle
        foot.position.y = -Math.hypot(reach, height)
        piston.position.y = 0.5 * foot.position.y
        piston.scale.y = -foot.position.y
        foot.rotation.set(angle - 0.58 * s * step * lift, s * 0.107, 0)
      }
      pose(t, step, joy)
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
