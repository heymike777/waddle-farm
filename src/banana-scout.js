import { MathUtils } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, box, cyl, group, lathe, line, ring, shade } from './toys.js'

const sides = [-1, 1]
const cocoa = 0x693344
const dark = 0x311a35
const peach = 0xffb477
const cream = 0xffda9b
const yellow = 0xffbf12
const mint = 0x29e5b6
const denim = 0x5747c0

function face(head, hats) {
  ball(head, cocoa, 0, 0, 0, 1.409, 1.239, 1.19)
  const eyes = []
  for (const s of sides) {
    const ear = group(head, s * 0.704, -0.035, -0.017)
    ear.rotation.y = s * 0.33
    ball(ear, cocoa, 0, 0, 0, 0.587, 0.616, 0.31)
    ball(ear, 0xeb7871, 0, 0, 0.072, 0.448, 0.473, 0.225)
    ball(ear, peach, -s * 0.038, -0.048, 0.118, 0.319, 0.302, 0.162)
    const mask = ball(head, cream, s * 0.247, 0.004, 0.419, 0.66, 0.727, 0.454)
    mask.rotation.set(0, 0.414 * s, -0.136 * s)
    const eye = group(head, 0.269 * s, 0.051, 0.638)
    eye.rotation.y = s * 0.295
    eyes.push(eye)
    ball(eye, dark, 0, 0, 0, 0.193, 0.264, 0.099)
    ball(eye, 0xffffff, -0.028, 0.05, 0.044, 0.062).finish = 'aether'
    ball(eye, 0xffbe55, 0.022, -0.055, 0.045, 0.032).finish = 'aether'
    const brow = ball(head, cocoa, s * 0.253, 0.239, 0.59, 0.158, 0.049, 0.036)
    brow.rotation.set(-0.49, s * 0.32, s * 0.19, 'YXZ')
    ball(head, 0xff8167, s * 0.415, -0.083, 0.553, 0.181, 0.083, 0.048).rotation.y = s * 0.8
  }
  ball(head, cream, 0, -0.223, 0.491, 0.968, 0.546, 0.475)
  for (const s of sides)
    ball(head, cocoa, s * 0.052, -0.126, 0.715, 0.042, 0.062, 0.023).rotation.z = 0.47 * s
  const grin = group(head, 0, -0.24, 0.723)
  ball(grin, dark, 0, -0.04, 0, 0.299, 0.212, 0.067)
  ball(grin, 0xff716b, 0, -0.093, 0.028, 0.198, 0.084, 0.031)
  line(
    head,
    dark,
    [
      [-0.218, -0.202, 0.706],
      [-0.124, -0.254, 0.724],
      [0, -0.271, 0.73],
      [0.124, -0.254, 0.724],
      [0.218, -0.202, 0.706],
    ],
    0.017,
  )
  if (!hats || hats === 'none') {
    const band = group(head, 0, 0.439, 0)
    band.rotation.z = -0.034
    lathe(band, yellow, 0, 0, 0, [
      [0.56, -0.077],
      [0.59, -0.067],
      [0.578, -0.036],
      [0.46, 0.061],
      [0.407, 0.081],
      [0.329, 0.075],
    ]).scale.z = 0.868
    for (const s of sides) {
      ball(band, yellow, -0.516, 0.046 + s * 0.074, -0.178, 0.421, 0.158, 0.143).rotation.z =
        -0.41 - s * 0.437
      ball(head, cocoa, 0.073 * s, 0.583, 0.04, 0.165, 0.317 - 0.072 * s, 0.23).rotation.z = -0.57
    }
    ball(band, 0xff9a0a, -0.493, 0, -0.108, 0.195, 0.209, 0.197)
  }
  return { eyes, grin }
}

function outfit(body) {
  ball(body, denim, 0, 0.796, 0, 1.055, 0.996, 0.913)
  ball(body, yellow, 0, 1.035, 0, 1.004, 0.699, 0.835)
  box(body, denim, 0, 0.854, 0.386, 0.622, 0.357, 0.136, 0.066)
  for (const s of sides) {
    box(body, denim, s * 0.273, 1.116, 0.315, 0.132, 0.425, 0.103).rotation.set(-0.55, 0, s * -0.255)
    cyl(body, yellow, s * 0.244, 0.973, 0.46, 0.046, 0.038).rotation.x = Math.PI / 2
  }
  box(body, 0x8176f5, 0, 0.764, 0.46, 0.349, 0.228, 0.069)
  for (const s of sides) ball(body, mint, s * 0.044, 0.765, 0.501, 0.073, 0.147, 0.032).rotation.z = -s * 0.78
  ring(body, 0x00ad96, 0, 1.26, 0, 0.381, 0.107).scale.y *= 0.914
  ring(body, mint, 0, 1.314, 0, 0.408, 0.1).scale.y *= 0.916
  for (const s of sides)
    ball(body, mint, 0.364 + s * 0.079, 1.116, 0.342, 0.138, 0.346, 0.11).rotation.z = 0.416 + s * 0.468
  ball(body, 0x0ccba3, 0.299, 1.224, 0.352, 0.206, 0.188, 0.19)
}

function curledTail(body) {
  const tail = group(body, -0.293, 0.563, -0.22)
  line(
    tail,
    cocoa,
    [
      [0, 0, 0],
      [-0.18, -0.1, -0.21],
      [-0.54, -0.135, -0.497],
      [-0.824, -0.023, -0.552],
      [-0.932, 0.221, -0.547],
      [-0.836, 0.434, -0.55],
      [-0.627, 0.464, -0.538],
      [-0.511, 0.309, -0.512],
      [-0.571, 0.191, -0.49],
    ],
    0.086,
  )
  ball(tail, peach, -0.596, 0.168, -0.49, 0.203)
  return tail
}

function fruit(body) {
  const banana = group(body)
  line(
    banana,
    yellow,
    [
      [-0.255, 0.101, 0],
      [-0.163, -0.035, 0],
      [0, -0.089, 0],
      [0.162, -0.046, 0],
      [0.237, 0.071, 0],
    ],
    0.086,
  )
  ball(banana, yellow, -0.255, 0.101, 0, 0.176)
  ball(banana, cocoa, -0.296, 0.174, 0, 0.079)
  ball(banana, yellow, 0.237, 0.071, 0, 0.176)
  cyl(banana, 0xffd833, 0.253, 0.148, 0, 0.063, 0.147, 0.71).rotation.z = -0.15
  cyl(banana, cocoa, 0.264, 0.223, 0, 0.05, 0.041).rotation.z = -0.15
  return banana
}

export function bananaScout(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.26, 1.438, 0.014, 0.5)
  outfit(body)
  const head = group(body, 0, 1.888, 0.046)
  const { eyes, grin } = face(head, look.hats)
  const tail = curledTail(body)
  const banana = fruit(body)
  const arms = sides.map((s) => {
    const shoulder = group(body, s * 0.46, 1.146, 0.109)
    ball(shoulder, cocoa, 0, -0.312, 0, 0.269, 0.659, 0.263)
    ball(shoulder, yellow, 0, -0.088, 0, 0.361, 0.442, 0.357)
    ring(shoulder, 0xff9608, 0, -0.219, 0, 0.135, 0.029)
    ring(shoulder, mint, 0, -0.478, 0, 0.117, 0.029)
    const hand = group(shoulder, 0, -0.618, 0.025)
    ball(hand, peach, 0, 0, 0, 0.339, 0.357, 0.32)
    ball(hand, peach, -s * 0.124, 0.042, 0.106, 0.148, 0.182, 0.153)
    return { shoulder, hand }
  })
  const feet = sides.map((s) => {
    const hip = group(root, s * 0.222, 0.539, 0)
    const leg = ball(hip, cocoa, 0, -0.176, 0, 0.276, 0.478, 0.283)
    ball(hip, denim, 0, -0.021, 0, 0.383, 0.398, 0.405)
    const foot = group(hip)
    ball(foot, peach, 0, 0, 0.057, 0.387, 0.284, 0.479)
    for (const j of [-1, 0, 1]) ball(foot, peach, j * 0.1, -0.032, 0.238, 0.149, 0.183, 0.176)
    return { hip, leg, foot }
  })
  const harness = group(body, 0, 1.075, -0.706)
  harness.scale.setScalar(0.9)
  const rack = group(body, 0, 1.589, -0.953)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'banana-scout')
  const gesture = harvestGesture({ lift: 0.19, hold: 0.51 })
  return {
    base,
    root,
    arms,
    feet,
    harness,
    rack,
    banana,
    tail,
    collect: gesture.collect,
    animate(t, phase, motion, jump, turn) {
      const toss = gesture.amount(t)
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const rise = jump + 0.091 * pass ** 2 + 0.021 * Math.sin(t * 3.1)
      const roll = 0.097 * pass - 0.108 * turn + 0.023 * Math.sin(t * 2.2)
      const lean = 0.139 * motion - 0.04 * toss
      body.position.set(0.661 * roll, rise, -0.6 * lean)
      body.rotation.set(lean, -0.128 * step, roll, 'YXZ')
      head.rotation.set(
        -0.354 - 0.113 * motion - 0.087 * toss,
        0.102 * Math.sin(1.91 * t) + 0.183 * turn + 0.257 * toss,
        -0.54 * roll - 0.123 * toss,
        'YXZ',
      )
      tail.rotation.set(0.078 * Math.sin(t * 3.7), 0.076 * step, 0.079 * pass - 0.126 * toss)
      for (const eye of eyes) eye.scale.y = 1 - 0.937 * Math.max(0, Math.sin(t * 2.53)) ** 340
      grin.scale.setScalar(Math.max(0.001, toss))
      for (const [i, s] of sides.entries()) {
        const offer = i === 1 ? toss : 0
        arms[i].shoulder.rotation.set(
          MathUtils.lerp(s * 0.83 * step - 0.284, -0.53, offer),
          0,
          s * MathUtils.lerp(0.285 + 0.318 * motion + 2.6 * jump, 1.614, offer),
          'ZXY',
        )
        const { hip, foot, leg } = feet[i]
        hip.position.y = 0.539 + rise
        const lift = Math.max(0, s * pass)
        const height = hip.position.y - (0.142 + jump + 0.291 * lift)
        const reach = s * (0.064 * (1 - motion) + 0.415 * step)
        const stride = Math.atan2(reach, height)
        hip.rotation.x = -stride
        foot.position.y = -Math.hypot(reach, height)
        leg.position.y = foot.position.y * 0.5
        leg.scale.y = 0.138 - foot.position.y
        foot.rotation.set(stride - 0.61 * lift * s * step, s * 0.138, 0)
      }
      // A single arc follows the first pickup, even if later ones extend the pose.
      const flight = MathUtils.clamp((gesture.elapsed(t) - 0.141) / 0.37, 0, 1)
      const arc = 4 * flight * (1 - flight)
      const { shoulder, hand } = arms[1]
      banana.position.copy(hand.position).applyQuaternion(shoulder.quaternion).add(shoulder.position)
      banana.position.x += 0.311 * arc
      banana.position.y += 0.352 * toss + 0.616 * arc
      banana.rotation.set(-0.3, 0, -0.35 + 0.68 * flight)
      banana.scale.setScalar(Math.max(0.001, toss))
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
