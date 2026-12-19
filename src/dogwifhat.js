import { MathUtils } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { shibaTail } from './bonk.js'
import { ball, box, group, lathe, line, shade } from './toys.js'

const sides = [-1, 1]
const honey = 0xed9b45
const cream = 0xfff3dc
const ink = 0x321f26
const rose = 0xff8db5

function knitHat(head) {
  const cap = group(head, 0, 0.229, 0.012)
  const wool = lathe(cap, rose, 0, 0, 0, [
    [0, -0.035],
    [0.565, -0.035],
    [0.65, -0.026],
    [0.683, 0],
    [0.692, 0.036],
    [0.678, 0.151],
    [0.656, 0.188],
    [0.618, 0.203],
    [0.597, 0.204],
    [0.604, 0.232],
    [0.596, 0.287],
    [0.552, 0.407],
    [0.489, 0.501],
    [0.394, 0.565],
    [0.278, 0.61],
    [0.149, 0.633],
    [0, 0.641],
  ])
  wool.scale.z = 0.922
  wool.finish = 'wifKnit'
  const label = group(cap, 0.317, 0.075, 0.561)
  label.rotation.set(-0.109, 0.457, 0, 'YXZ')
  box(label, cream, 0, 0, 0, 0.156, 0.177, 0.031, 0.013)
  ball(label, 0x9b4061, 0, -0.023, 0.018, 0.072, 0.057, 0.016)
  for (const i of [-1, 0, 1])
    ball(label, 0x9b4061, i * 0.037, 0.037 - 0.017 * i * i, 0.018, 0.026, 0.034, 0.016)
  return cap
}

function face(head, standard) {
  const beanie = standard ? knitHat(head) : null
  const skull = lathe(head, honey, 0, 0, 0.047, [
    [0, -0.531],
    [0.264, -0.498],
    [0.478, -0.416],
    [0.619, -0.301],
    [0.688, -0.193],
    [0.704, -0.093],
    [0.687, 0.016],
    [0.63, 0.164],
    [0.54, 0.322],
    [0.415, 0.432],
    [0.27, 0.495],
    [0, 0.536],
  ])
  skull.scale.z = 0.858
  skull.finish = 'wifFace'
  const eyes = sides.map((s) => {
    const ear = group(head, s * 0.522, 0.197, 0.018)
    ear.rotation.z = -s * (standard ? 0.711 : 0.91)
    const profile = [
      [0, -0.139],
      [0.169, -0.065],
      [0.192, 0],
      [0.153, 0.121],
      [0.094, 0.246],
      [0.051, 0.316],
      [0, 0.341],
    ]
    lathe(ear, honey, 0, 0, 0, profile).scale.z = 0.68
    lathe(ear, 0xffba96, 0, 0.016, 0.075, profile).scale.set(0.678, 0.74, 0.397)
    const brow = ball(head, cream, s * 0.281, 0.162, 0.535, 0.137, 0.069, 0.053)
    brow.rotation.set(-0.41, s * 0.44, -s * 0.23, 'YXZ')
    const eye = group(head, 0.286 * s, 0.014, 0.583)
    eye.rotation.y = s * 0.376
    ball(eye, ink, 0, 0, 0, 0.155, 0.178, 0.09).finish = 'gloss'
    ball(eye, 0xffffff, -0.024, 0.034, 0.041, 0.044).finish = 'aether'
    const blush = ball(head, 0xff9685, s * 0.419, -0.1, 0.535, 0.156, 0.068, 0.038)
    blush.rotation.y = 0.595 * s
    return eye
  })
  ball(head, cream, 0, -0.199, 0.556, 0.765, 0.487, 0.478)
  const tongue = group(head, 0, -0.23, 0.784)
  ball(tongue, ink, 0, -0.037, -0.014, 0.255, 0.174, 0.056)
  ball(tongue, 0xff6880, 0, -0.102, 0.014, 0.172, 0.203, 0.084)
  ball(tongue, 0xc63554, 0, -0.076, 0.055, 0.014, 0.086, 0.01)
  for (const s of sides) {
    line(
      head,
      ink,
      [
        [0, -0.164, 0.798],
        [0, -0.215, 0.798],
        [s * 0.096, -0.251, 0.782],
        [s * 0.175, -0.204, 0.769],
      ],
      0.014,
    )
    for (const [x, y] of [
      [0.185, -0.128],
      [0.224, -0.162],
      [0.17, -0.17],
    ])
      ball(head, 0xac6744, x * s, y, 0.788 - 0.19 * x, 0.023)
  }
  const nose = lathe(head, ink, 0, -0.098, 0.773, [
    [0, -0.083],
    [0.052, -0.068],
    [0.113, -0.004],
    [0.114, 0.034],
    [0.084, 0.057],
    [0, 0.066],
  ])
  nose.finish = 'gloss'
  nose.scale.z = 0.676
  ball(head, 0xffdfce, -0.033, -0.068, 0.845, 0.04, 0.02, 0.013)
  return { beanie, eyes, tongue }
}

function heart(body, s) {
  const pivot = group(body)
  for (const side of sides)
    ball(pivot, 0xff4a79, side * 0.053, 0, 0, 0.177, 0.267, 0.128).rotation.z = -side * 0.64
  pivot.rotation.set(-0.354, 0, -s * 0.239)
  return pivot
}

export function dogwifhat(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.19, 1.394, 0.014, 0.53)
  ball(body, honey, 0, 0.864, 0, 1.016, 1.147, 0.96).finish = 'wifBib'
  const head = group(body, 0, 1.748, 0.065)
  const { beanie, eyes, tongue } = face(head, !look.hats || look.hats === 'none')
  const hearts = sides.map((s) => heart(body, s))
  const wag = shibaTail(body, look.backpacks !== 'none', honey)
  const arms = sides.map((s) => {
    const shoulder = group(body, s * 0.466, 1.101, 0.094)
    ball(shoulder, honey, 0, -0.186, 0, 0.31, 0.634, 0.309)
    ball(shoulder, cream, 0, -0.476, 0.037, 0.302, 0.316, 0.33)
    ball(shoulder, cream, -s * 0.106, -0.461, 0.137, 0.133, 0.147, 0.119)
    return { shoulder }
  })
  const feet = sides.map((s) => {
    const hip = group(root, s * 0.205, 0.563, 0)
    const leg = ball(hip, honey, 0, -0.2, 0, 0.314, 0.58, 0.332)
    const foot = group(hip)
    ball(foot, cream, 0, 0, 0.043, 0.366, 0.284, 0.47)
    for (const j of [-1, 0, 1]) ball(foot, cream, j * 0.09, -0.034, 0.216, 0.147, 0.205, 0.19)
    return { hip, foot, leg }
  })
  const harness = group(body, 0, 1.055, -0.701)
  harness.scale.setScalar(0.9)
  const rack = group(body, 0, 1.558, -0.933)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'dogwifhat')
  const gesture = harvestGesture({ lift: 0.16 })
  return {
    base,
    root,
    arms,
    feet,
    harness,
    rack,
    beanie,
    tongue,
    collect: gesture.collect,
    animate(t, phase, motion, jump, turn) {
      const dt = gesture.effectTime(t)
      const perk = gesture.amount(t)
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const rise = jump + 0.082 * pass ** 2 + 0.016 * Math.sin(t * 3)
      const roll = 0.065 * pass - 0.11 * turn + 0.018 * Math.sin(t * 1.76)
      const lean = 0.133 * motion
      body.position.set(0.65 * roll, rise, -0.65 * lean)
      body.rotation.set(lean, -0.11 * step, roll, 'YXZ')
      head.rotation.set(
        -0.361 - 0.107 * motion - 0.067 * perk,
        0.074 * Math.sin(1.6 * t) + 0.192 * turn,
        0.065 - 0.344 * roll - 0.203 * perk,
        'YXZ',
      )
      if (beanie) {
        beanie.position.y = 0.229 + 0.125 * perk + 0.017 * pass ** 2
        beanie.rotation.set(-0.055 + 0.042 * step, 0, -0.051 + 0.204 * perk)
      }
      const blink = 1 - 0.932 * Math.max(0, Math.cos(t * 2.091 + 1.57)) ** 382
      for (const eye of eyes) eye.scale.y = blink
      tongue.scale.setScalar(Math.max(0.001, perk))
      for (const [i, s] of sides.entries()) {
        const u = MathUtils.clamp((dt - 0.06 * i) / 0.544, 0, 1)
        hearts[i].position.set(s * (0.926 + 0.389 * u), 2.02 + 0.987 * u, 0.195)
        hearts[i].scale.setScalar(Math.max(0.001, Math.sin(Math.PI * u) * (1 - 0.2 * i)))
        arms[i].shoulder.rotation.set(
          s * 0.756 * step - 0.367 - 0.048 * Math.sin(3 * t) - 0.58 * perk,
          0,
          s * (0.188 + 0.265 * motion + 2.7 * jump + 0.751 * perk),
          'ZXY',
        )
        const { hip, foot, leg } = feet[i]
        hip.position.y = 0.563 + rise
        const lift = Math.max(0, s * pass)
        const reach = s * (0.058 * (1 - motion) + 0.411 * step)
        const height = hip.position.y - (0.142 + jump + 0.268 * lift)
        const stride = Math.atan2(reach, height)
        hip.rotation.x = -stride
        foot.position.y = -Math.hypot(reach, height)
        leg.position.y = 0.5 * foot.position.y
        leg.scale.y = 0.118 - foot.position.y
        foot.rotation.set(stride - 0.62 * lift * s * step, s * 0.128, 0)
      }
      wag(t, phase, motion, jump, turn)
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
