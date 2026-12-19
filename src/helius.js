import { MathUtils } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, group, lathe, line, part, ring, shade, TAU } from './toys.js'
import { tailTube } from './tail.js'

const sides = [-1, 1]
const orange = 0xe84125
const honey = 0xffb636
const cream = 0xfff0cc
const ink = 0x2a1923

function mane(head, bare) {
  ball(head, orange, 0, 0, -0.061, 1.49, bare ? 1.34 : 1.119, 1.037)
  const rays = []
  // Seven long points alternate with seven short ones around the solar disc.
  for (let i = 0; i < 14; i++) {
    const angle = (i * TAU) / 14
    if (!bare && Math.cos(angle) > 0.57) continue
    const pivot = group(head, 0, 0, -0.063)
    pivot.rotation.z = angle
    const tuft = lathe(pivot, i % 2 ? orange : 0xff7422, 0, 0.508, 0, [
      [0, -0.25],
      [0.153, -0.154],
      [0.214, 0],
      [0.199, 0.118],
      [0.145, 0.243],
      [0.062, 0.361],
      [0.031, 0.392],
      [0, 0.402],
    ])
    tuft.scale.z = 1.145
    tuft.finish = 'sunray'
    const spark = group(pivot, 0, 0, 0.131)
    for (const a of [0, Math.PI / 2]) {
      const gleam = ball(spark, 0xffed70, 0, 0, 0, 0.049, 0.183, 0.047)
      gleam.finish = 'aether'
      gleam.rotation.z = a
    }
    rays.push({ tuft, spark, angle, short: i % 2 })
  }
  return rays
}

function face(head, bare) {
  const rays = mane(head, bare)
  ball(head, honey, 0, -0.017, 0.144, 1.26, 1.133, 0.962)
  const eyes = []
  for (const s of sides) {
    const ear = group(head, s * (bare ? 0.469 : 0.542), bare ? 0.41 : 0.255, 0.154)
    ear.rotation.y = s * 0.25
    ball(ear, honey, 0, 0, 0, 0.425, 0.442, 0.283)
    ball(ear, 0xb34728, 0, 0, 0.078, 0.278, 0.29, 0.17)
    ball(ear, 0xff9461, 0, -0.036, 0.137, 0.206, 0.19, 0.115)
    const eye = group(head, s * 0.266, 0.046, 0.576)
    eye.rotation.y = s * 0.354
    eyes.push(eye)
    ball(eye, ink, 0, 0, 0, 0.181, 0.234, 0.081)
    ball(eye, 0xffffff, -0.025, 0.044, 0.037, 0.061).finish = 'aether'
    ball(eye, 0xffce65, 0.022, -0.051, 0.037, 0.027).finish = 'aether'
    const brow = ball(head, 0x92391a, s * 0.273, 0.225, 0.532, 0.129, 0.046, 0.042)
    brow.rotation.set(0, 0.435 * s, -s * 0.18, 'YXZ')
    const blush = ball(head, 0xff7751, s * 0.389, -0.096, 0.513, 0.174, 0.089, 0.046)
    blush.rotation.y = 0.603 * s
    ball(head, cream, s * 0.113, -0.134, 0.564, 0.336, 0.249, 0.213)
    for (const [x, y] of [
      [0.149, -0.11],
      [0.185, -0.155],
      [0.209, -0.098],
    ])
      ball(head, 0xbe733d, x * s, y, 0.663 - 0.18 * (x - 0.149), 0.024)
  }
  ball(head, cream, 0, -0.239, 0.507, 0.378, 0.243, 0.195)
  const mouth = group(head, 0, -0.204, 0.604)
  ball(mouth, ink, 0, -0.018, 0, 0.207, 0.173, 0.07)
  ball(mouth, 0xff7675, 0, -0.069, 0.026, 0.128, 0.065, 0.02)
  const nose = lathe(head, ink, 0, -0.081, 0.661, [
    [0, -0.07],
    [0.043, -0.047],
    [0.089, 0.009],
    [0.08, 0.039],
    [0.043, 0.052],
    [0, 0.054],
  ])
  nose.scale.z = 0.68
  ball(head, 0xffd5a5, -0.024, -0.055, 0.715, 0.045, 0.018, 0.012)
  for (const s of sides)
    line(
      head,
      ink,
      [
        [0, -0.126, 0.674],
        [s * 0.064, -0.187, 0.67],
        [s * 0.147, -0.164, 0.666],
      ],
      0.012,
    )
  return { rays, eyes, mouth }
}

function tail(body) {
  const { mesh, wag } = tailTube(
    1.37,
    (u) => {
      const tip = MathUtils.smoothstep(u, 0.698, 0.874)
      return (0.068 + 0.078 * tip) * (1 - MathUtils.smoothstep(u, 0.892, 1))
    },
    0.104,
    (link, center, follow, t, phase, motion, jump, turn) => {
      const u = link.u
      const bend = MathUtils.smoothstep(u, 0.49, 1)
      const yaw =
        (1.03 + 0.35 * Math.sin(3 * t - 1.6 * u)) * (1 - motion) +
        motion * (0.39 * Math.sin(phase - 3 * u) - 0.414 * turn)
      const pitch = -0.384 + bend * (2.19 - 1.071 * motion + 0.23 * Math.sin(4 * t) + jump)
      link.yaw += (yaw * MathUtils.smoothstep(u, 0, 0.24) - link.yaw) * follow
      link.pitch += (pitch - link.pitch) * follow
    },
  )
  part(body, mesh, honey, 0, 0.503, -0.315).finish = 'lionTail'
  return wag
}

export function helius(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.24, 1.44, 0.014, 0.53)
  ball(body, 0x262538, 0, 0.842, 0, 1.062, 1.122, 0.956).finish = 'heliusJacket'
  ring(body, orange, 0, 0.606, 0, 0.462, 0.042)
  const head = group(body, 0, 1.785, 0.067)
  const { rays, eyes, mouth } = face(head, !look.hats || look.hats === 'none')
  const wag = tail(body)
  const arms = sides.map((s) => {
    const shoulder = group(body, s * 0.472, 1.071, 0.068)
    ball(shoulder, 0x383242, 0, -0.162, 0, 0.324, 0.573, 0.315)
    ring(shoulder, orange, 0, -0.315, 0, 0.127, 0.047)
    ball(shoulder, honey, 0, -0.458, 0.034, 0.336, 0.332, 0.331)
    ball(shoulder, cream, -s * 0.103, -0.445, 0.129, 0.154, 0.167, 0.148)
    return { shoulder }
  })
  const feet = sides.map((s) => {
    const hip = group(root, s * 0.216, 0.563, 0)
    const leg = ball(hip, honey, 0, -0.2, 0, 0.303, 0.577, 0.304)
    const foot = group(hip)
    ball(foot, honey, 0, 0, 0.042, 0.366, 0.284, 0.45)
    for (const j of [-1, 0, 1]) ball(foot, cream, j * 0.098, -0.024, 0.199, 0.155, 0.211, 0.205)
    return { hip, foot, leg }
  })
  const harness = group(body, 0, 1.055, -0.703)
  harness.scale.setScalar(0.9)
  const rack = group(body, 0, 1.558, -0.933)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'helius')
  const gesture = harvestGesture({ lift: 0.16, lower: 0.24 })
  return {
    base,
    root,
    arms,
    feet,
    harness,
    rack,
    rays,
    collect: gesture.collect,
    animate(t, phase, motion, jump, turn) {
      const dt = gesture.effectTime(t)
      const flare = gesture.amount(t)
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const rise = jump + 0.078 * pass ** 2 + 0.015 * Math.sin(t * 3)
      const roll = 0.055 * pass - 0.112 * turn + 0.018 * Math.sin(t * 1.76)
      const lean = 0.129 * motion
      body.position.set(0.65 * roll, rise, -0.65 * lean)
      body.rotation.set(lean, -0.104 * step, roll, 'YXZ')
      head.rotation.set(
        -0.385 - 0.102 * motion - 0.087 * flare,
        0.085 * Math.sin(1.54 * t) + 0.186 * turn,
        -0.374 * roll + 0.081 * flare,
        'YXZ',
      )
      const blink = 1 - 0.926 * Math.max(0, Math.cos(t * 2.186 + 1.67)) ** 362
      for (const eye of eyes) eye.scale.y = blink * (1 + 0.1 * flare)
      mouth.scale.setScalar(0.15 + 0.93 * flare)
      for (const { tuft, spark, angle, short } of rays) {
        const spring = 0.024 * Math.sin(3 * t + 2 * angle) + 0.029 * motion * Math.cos(phase - angle)
        const up = Math.cos(angle)
        const length = 1 - 0.25 * short + spring + 0.39 * flare
        tuft.scale.y = length * (1 - 0.69 * Math.max(0, -up))
        tuft.rotation.z = 0.065 * step - 0.083 * flare
        const progress = MathUtils.clamp((dt - short * 0.064) / 0.42, 0, 1)
        spark.position.y = 0.981 + 0.39 * progress
        spark.scale.setScalar(up < -0.45 ? 0.001 : Math.max(0.001, Math.sin(Math.PI * progress)))
        spark.rotation.z = progress * 1.31
      }
      for (const [i, s] of sides.entries()) {
        arms[i].shoulder.rotation.set(
          s * 0.769 * step - 0.314 - 0.034 * Math.sin(3 * t),
          0,
          s * (0.24 + 0.244 * motion + 2.99 * jump + 0.36 * flare),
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
