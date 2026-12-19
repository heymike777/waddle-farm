import { MathUtils } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, cyl, group, lathe, line, ring, shade } from './toys.js'

const sides = [-1, 1]
const fur = 0xc7682f
const caramel = 0xf19a49
const cream = 0xffdf9f
const chocolate = 0x351b21
const teal = 0x087d76
const trim = 0x084f55
const gold = 0xffb514

function face(head, hats) {
  lathe(head, fur, 0, 0, 0, [
    [0, -0.558],
    [0.253, -0.531],
    [0.461, -0.471],
    [0.611, -0.374],
    [0.705, -0.237],
    [0.742, -0.063],
    [0.721, 0.12],
    [0.653, 0.289],
    [0.508, 0.434],
    [0.329, 0.529],
    [0.168, 0.569],
    [0, 0.58],
  ]).scale.z = 0.855
  const covered = hats && hats !== 'none' && hats !== 'crown'
  const eyes = []
  for (const s of sides) {
    const ear = group(head, s * (covered ? 0.665 : 0.533), covered ? 0.21 : 0.402, -0.044)
    ear.rotation.y = s * 0.32
    if (covered) ear.scale.setScalar(0.82)
    ball(ear, fur, 0, 0, 0, 0.525, 0.519, 0.332)
    ball(ear, 0x793328, 0, 0, 0.086, 0.358, 0.352, 0.219)
    ball(ear, 0xf09360, 0, -0.04, 0.147, 0.274, 0.235, 0.134)
    const eye = group(head, 0.302 * s, 0.054, 0.568)
    eye.rotation.set(-0.141, s * 0.376, 0, 'YXZ')
    eyes.push(eye)
    ball(eye, chocolate, 0, 0, 0, 0.199, 0.238, 0.112)
    ball(eye, 0xfffcf4, -0.028, 0.044, 0.05, 0.065).finish = 'aether'
    ball(eye, 0xffb764, 0.031, -0.045, 0.051, 0.031).finish = 'aether'
    const brow = ball(head, 0x6a2e1f, s * 0.285, 0.24, 0.516, 0.146, 0.054, 0.043)
    brow.rotation.set(-0.349, 0.411 * s, 0.081 * s, 'YXZ')
    const blush = ball(head, 0xf47855, 0.456 * s, -0.086, 0.497, 0.193, 0.084, 0.041)
    blush.rotation.y = 0.653 * s
  }
  ball(head, cream, 0, -0.163, 0.561, 0.679, 0.475, 0.383)
  const nose = lathe(head, chocolate, 0, -0.076, 0.744, [
    [0, -0.094],
    [0.048, -0.078],
    [0.121, -0.013],
    [0.131, 0.03],
    [0.104, 0.062],
    [0.06, 0.073],
    [0, 0.075],
  ])
  nose.scale.z = 0.67
  ball(head, 0xffdec0, -0.043, -0.041, 0.823, 0.065, 0.025, 0.015)
  const mouth = group(head, 0, -0.211, 0.732)
  ball(mouth, chocolate, 0, -0.041, 0, 0.212, 0.162, 0.059)
  ball(mouth, 0xff7679, 0, -0.086, 0.026, 0.133, 0.063, 0.022)
  line(
    head,
    chocolate,
    [
      [0, -0.127, 0.757],
      [0, -0.206, 0.756],
    ],
    0.013,
  )
  for (const s of sides) {
    line(
      head,
      chocolate,
      [
        [0, -0.202, 0.754],
        [0.074 * s, -0.234, 0.746],
        [0.148 * s, -0.197, 0.732],
      ],
      0.014,
    )
    for (const [x, y, z] of [
      [0.189, -0.103, 0.717],
      [0.225, -0.159, 0.703],
      [0.169, -0.15, 0.73],
    ])
      ball(head, 0xb85f35, x * s, y, z, 0.028)
  }
  if (!covered && hats !== 'crown') {
    for (const s of sides) {
      const curl = ball(head, caramel, s * 0.063, 0.546, 0.141, 0.145, 0.224, 0.142)
      curl.rotation.z = -0.65
    }
  }
  return { eyes, mouth }
}

function hoodie(body) {
  ball(body, fur, 0, 0.574, 0, 0.953, 0.558, 0.848)
  lathe(body, teal, 0, 0.903, 0, [
    [0, -0.437],
    [0.425, -0.415],
    [0.526, -0.354],
    [0.582, -0.256],
    [0.605, -0.105],
    [0.589, 0.048],
    [0.543, 0.226],
    [0.419, 0.409],
    [0, 0.468],
  ]).scale.z = 0.876
  ring(body, trim, 0, 0.566, 0, 0.519, 0.052).scale.y *= 0.876
  ball(body, 0x086061, 0, 1.228, -0.186, 1.224, 0.518, 0.876)
  ring(body, 0x14a799, 0, 1.329, 0, 0.481, 0.102).scale.y *= 0.9
  for (const s of sides) {
    line(
      body,
      cream,
      [
        [s * 0.204, 1.339, 0.369],
        [s * 0.275, 1.179, 0.392],
        [s * 0.307, 1.014, 0.441],
      ],
      0.019,
    )
    ball(body, gold, s * 0.307, 1.014, 0.442, 0.062, 0.091, 0.06)
  }
  // Three embroidered cells follow the curve of the hoodie.
  for (const [x, y, z] of [
    [0, 0.982, 0.516],
    [-0.113, 0.794, 0.522],
    [0.113, 0.794, 0.522],
  ]) {
    const patch = group(body, x, y, z)
    patch.rotation.set(y > 0.9 ? -0.204 : 0, x * 1.52, 0, 'YXZ')
    for (const [r, color, depth] of [
      [0.123, cream, 0],
      [0.097, gold, 0.014],
    ]) {
      cyl(patch, color, 0, 0, depth, r, 0.034, 1, 6).rotation.x = Math.PI / 2
    }
  }
}

function honeybee(body) {
  const bee = group(body)
  ball(bee, chocolate, 0.068, 0, 0, 0.295, 0.229, 0.224)
  ball(bee, gold, 0.142, 0, 0, 0.184, 0.208, 0.204)
  ball(bee, gold, -0.081, 0, 0, 0.259, 0.254, 0.247)
  const wings = sides.map((s) => {
    ball(bee, chocolate, -0.15, 0, s * 0.1, 0.052)
    ball(bee, chocolate, -0.168, 0.129, s * 0.057, 0.036)
    line(
      bee,
      chocolate,
      [
        [-0.134, 0.069, s * 0.042],
        [-0.168, 0.129, s * 0.057],
      ],
      0.009,
    )
    const wing = group(bee, 0.014, 0.079, 0)
    ball(wing, 0xd3f7ff, 0, 0.089, 0, 0.136, 0.226, 0.054)
    wing.rotation.z = s * 0.48
    return wing
  })
  return { bee, wings }
}

export function honeyBear(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.38, 1.54, 0.014, 0.53)
  hoodie(body)
  const head = group(body, 0, 1.891, 0.057)
  const { eyes, mouth } = face(head, look.hats)
  const { bee, wings } = honeybee(body)
  const arms = sides.map((s) => {
    const shoulder = group(body, s * 0.532, 1.137, 0.116)
    ball(shoulder, teal, 0, -0.158, 0, 0.382, 0.612, 0.388)
    cyl(shoulder, trim, 0, -0.329, 0, 0.179, 0.12)
    ring(shoulder, 0x19bda4, 0, -0.339, 0, 0.177, 0.013)
    const hand = group(shoulder, 0, -0.509, 0.026)
    ball(hand, fur, 0, 0, 0, 0.371, 0.363, 0.354)
    ball(hand, caramel, -s * 0.141, 0.017, 0.083, 0.168, 0.19, 0.163)
    ball(hand, 0x80362a, 0, 0.031, 0.16, 0.162, 0.123, 0.059)
    for (const j of [-1, 0, 1])
      ball(hand, 0x80362a, j * 0.077, -0.097 + j * j * 0.025, 0.145, 0.059, 0.069, 0.043)
    return { shoulder, hand }
  })
  const feet = sides.map((s) => {
    const hip = group(root, 0.244 * s, 0.579, 0)
    const leg = ball(hip, fur, 0, -0.21, 0, 0.354, 0.537, 0.362)
    const foot = group(hip)
    ball(foot, fur, 0, 0, 0.047, 0.423, 0.304, 0.511)
    for (const j of [-1, 0, 1]) ball(foot, caramel, j * 0.113, -0.029, 0.217, 0.173, 0.212, 0.193)
    return { hip, foot, leg }
  })
  const harness = group(body, 0, 1.065, -0.762)
  harness.scale.setScalar(0.9)
  const rack = group(body, 0, 1.59, -0.982)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'honey-bear')
  const gesture = harvestGesture({ lift: 0.24 })
  return {
    base,
    root,
    arms,
    feet,
    harness,
    rack,
    bee,
    collect: gesture.collect,
    animate(t, phase, motion, jump, turn) {
      const greet = gesture.amount(t)
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const rise = jump + 0.075 * pass ** 2 + 0.019 * Math.sin(3 * t)
      const roll = 0.077 * pass - 0.108 * turn + 0.024 * Math.sin(1.81 * t)
      const lean = 0.121 * motion - 0.035 * greet
      body.position.set(0.68 * roll, rise, -0.64 * lean)
      body.rotation.set(lean, -0.093 * step, roll, 'YXZ')
      head.rotation.set(
        -0.343 - 0.089 * motion + 0.049 * greet,
        0.083 * Math.sin(1.7 * t) + 0.147 * turn + 0.29 * greet,
        -0.48 * roll - 0.122 * greet,
        'YXZ',
      )
      const blink = 1 - 0.925 * Math.max(0, Math.sin(t * 2.35)) ** 360
      for (const eye of eyes) eye.scale.y = blink * (1 + 0.087 * greet)
      mouth.scale.setScalar(Math.max(0.001, greet))
      bee.scale.setScalar(Math.max(0.001, greet))
      bee.position.set(1.119 + 0.29 * (1 - greet), 1.736 + 0.4 * (1 - greet) + 0.052 * Math.sin(t * 9), 0.486)
      bee.rotation.set(-0.18, 0.22, 0.136 * Math.sin(t * 8))
      for (const [i, s] of sides.entries()) {
        wings[i].rotation.x = s * (0.6 + 0.444 * Math.sin(36 * t))
        const offer = i === 1 ? greet : 0
        arms[i].hand.rotation.x = MathUtils.lerp(1.71, -0.146, offer)
        arms[i].shoulder.rotation.set(
          MathUtils.lerp(s * 0.74 * step - 0.282, -0.433, offer),
          0,
          s * MathUtils.lerp(0.286 + 0.252 * motion + 2.7 * jump, 1.787, offer),
          'ZXY',
        )
        const { hip, foot, leg } = feet[i]
        hip.position.y = 0.579 + rise
        const lift = Math.max(0, s * pass)
        const height = hip.position.y - (0.152 + jump + 0.27 * lift)
        const reach = s * (0.062 * (1 - motion) + 0.407 * step)
        const stride = Math.atan2(reach, height)
        hip.rotation.x = -stride
        foot.position.y = -Math.hypot(reach, height)
        leg.position.y = 0.5 * foot.position.y
        leg.scale.y = 0.142 - foot.position.y
        foot.rotation.set(stride - 0.613 * lift * s * step, s * 0.13, 0)
      }
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
