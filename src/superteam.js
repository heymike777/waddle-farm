import { MathUtils, Shape, ShapeGeometry } from 'three'
import { accessory, dress } from './accessories.js'
import { ball, geometry, group, lathe, line, part, ring, shade } from './toys.js'

const sides = [-1, 1]
const purple = 0x5522e0
const yellow = 0xf4a60b
const lilac = 0xbcb3ff
const honey = 0xffc337
const plum = 0x301678
const ink = 0x1b1038

// Superteam's 42 × 32 symbol from https://superteam.fun/branding.
// Use the original curves, with the SVG y axis pointing down.
function emblem(body) {
  const logo = geometry('superteam-symbol', () => {
    const s = new Shape()
    s.moveTo(0, 7.22433)
    s.bezierCurveTo(0, 12.9205, 4.07522, 15.0043, 8.61369, 15.6993)
    s.lineTo(0, 15.6993)
    s.lineTo(0, 32)
    s.lineTo(8.28973, 32)
    s.bezierCurveTo(16.6252, 32, 17.5978, 28.2952, 17.5978, 24.7757)
    s.bezierCurveTo(17.5978, 20.4688, 14.6338, 17.459, 10.0495, 16.3007)
    s.lineTo(17.5978, 16.3007)
    s.lineTo(17.5978, 0)
    s.lineTo(9.30807, 0)
    s.bezierCurveTo(0.972554, 0, 0, 3.70477, 0, 7.22433)
    const t = new Shape()
    t.moveTo(20.2372, 0)
    t.lineTo(32.6944, 0)
    t.lineTo(32.6944, 4.90892)
    t.lineTo(41.4468, 4.90892)
    t.lineTo(41.4468, 8.28973)
    t.bezierCurveTo(41.4468, 12.8741, 37.742, 16.5795, 33.1571, 16.5795)
    t.lineTo(32.6938, 16.5795)
    t.lineTo(32.6944, 31.9071)
    t.lineTo(31.2127, 31.9071)
    t.bezierCurveTo(22.1822, 31.9071, 20.3765, 25.6088, 20.3765, 20.0055)
    t.closePath()
    const paths = [s, t].map((path) => new Shape(path.getPoints().map((p) => p.set(p.x - 20.7234, 16 - p.y))))
    return new ShapeGeometry(paths).scale(0.014, 0.014, 1)
  })
  const badge = group(body, 0, 1.08, 0.468)
  badge.rotation.x = -0.14
  const plate = lathe(badge, purple, 0, 0, 0, [
    [0, -0.116],
    [0.34, -0.1],
    [0.4, -0.052],
    [0.412, 0.013],
    [0.398, 0.051],
    [0.368, 0.072],
    [0, 0.072],
  ])
  plate.rotation.x = Math.PI / 2
  plate.scale.z = 0.827
  part(badge, logo, yellow, 0, 0, 0.074).finish = 'aether'
}

function helmet(head, bare) {
  ball(head, purple, 0, 0, -0.086, 1.492, 1.279, 1.077)
  const face = group(head, 0, -0.046, 0)
  face.scale.y = 0.74
  const rim = lathe(face, plum, 0, 0, 0, [
    [0, 0.03],
    [0.669, 0.11],
    [0.684, 0.227],
    [0.667, 0.321],
    [0.637, 0.389],
    [0.602, 0.421],
    [0.561, 0.428],
    [0.519, 0.418],
    [0, 0.337],
  ])
  rim.rotation.x = Math.PI / 2
  const mask = lathe(face, honey, 0, 0, 0, [
    [0, 0.272],
    [0.594, 0.355],
    [0.566, 0.418],
    [0.526, 0.491],
    [0.456, 0.559],
    [0.371, 0.617],
    [0.277, 0.658],
    [0.186, 0.685],
    [0.092, 0.7],
    [0, 0.705],
  ])
  mask.rotation.x = Math.PI / 2
  const eyes = [],
    feelers = []
  for (const s of sides) {
    const temple = group(head, s * 0.689, -0.037, -0.057)
    ball(temple, plum, 0, 0, 0, 0.242, 0.511, 0.504)
    ball(temple, yellow, s * 0.068, 0, 0, 0.191, 0.413, 0.408)
    ball(temple, honey, s * 0.14, 0, 0, 0.134, 0.263, 0.261)
    const eye = group(head, s * 0.263, 0.026, 0.655)
    eye.rotation.y = 0.35 * s
    ball(eye, ink, 0, 0, 0, 0.209, 0.296, 0.092)
    ball(eye, 0xffffff, -0.025, 0.057, 0.044, 0.069).finish = 'aether'
    ball(eye, lilac, 0.04, -0.059, 0.04, 0.031).finish = 'aether'
    eyes.push(eye)
    ball(head, 0xff7847, s * 0.401, -0.142, 0.584, 0.182, 0.087, 0.047).rotation.y = s * 0.554
    ball(head, plum, s * 0.254, 0.233, 0.57, 0.146, 0.048, 0.052).rotation.set(
      -0.6,
      0.35 * s,
      s * 0.177,
      'YXZ',
    )
    if (bare) {
      const feeler = group(head, s * 0.271, 0.534, 0.043)
      line(
        feeler,
        plum,
        [
          [0, -0.071, 0],
          [0.054 * s, 0.124, 0.021],
          [0.129 * s, 0.252, 0.07],
          [0.229 * s, 0.31, 0.136],
        ],
        0.035,
      )
      ball(feeler, yellow, 0.225 * s, 0.31, 0.136, 0.207).finish = 'gloss'
      feelers.push(feeler)
    }
  }
  line(
    head,
    ink,
    [
      [-0.119, -0.119, 0.691],
      [-0.066, -0.166, 0.689],
      [0, -0.179, 0.688],
      [0.081, -0.154, 0.689],
      [0.123, -0.107, 0.694],
    ],
    0.019,
  )
  const wink = group(head, 0.263, 0.026, 0.655)
  wink.rotation.y = 0.35
  line(
    wink,
    ink,
    [
      [-0.092, -0.008, 0],
      [-0.016, 0.031, 0.013],
      [0.048, 0.024, 0.009],
      [0.092, -0.01, 0],
    ],
    0.023,
  )
  return { eyes, feelers, wink }
}

function wings(body, s) {
  const hub = group(body, s * 0.394, 1.277, -0.298)
  for (const [angle, length, width] of [
    [0.692, 0.968, 0.431],
    [1.592, 0.697, 0.342],
  ]) {
    const wing = group(hub)
    wing.rotation.z = -s * angle
    ball(wing, 0x927cfa, 0, length * 0.454, 0, width, length, 0.122)
    ball(wing, 0xc3ebff, 0, length * 0.468, 0.022, width * 0.884, length * 0.916, 0.112)
    ball(
      wing,
      0xf6ffff,
      -s * width * 0.198,
      length * 0.644,
      0.077,
      width * 0.12,
      length * 0.23,
      0.025,
    ).rotation.z = -0.22 * s
  }
  return hub
}

function arm(body, s) {
  const shoulder = group(body, s * 0.491, 1.32, 0.08)
  ball(shoulder, purple, 0, -0.104, 0, 0.369, 0.482, 0.378)
  ring(shoulder, lilac, 0, -0.191, 0, 0.165, 0.029)
  const elbow = group(shoulder, 0, -0.331, 0)
  ball(elbow, plum, 0, 0, 0, 0.288, 0.408, 0.306)
  ball(elbow, yellow, 0, -0.148, 0, 0.369, 0.31, 0.365)
  ring(elbow, honey, 0, -0.093, 0, 0.173, 0.038)
  const hand = group(elbow, 0, -0.328, 0)
  ball(hand, honey, 0, 0, 0, 0.392, 0.391, 0.419)
  ball(hand, yellow, -s * 0.119, 0.034, 0.143, 0.177, 0.227, 0.157).rotation.z = -s * 0.41
  return { shoulder, elbow, hand }
}

function boot(root, s) {
  const hip = group(root, s * 0.248, 0.592, 0)
  const leg = ball(hip, plum, 0, -0.18, 0, 0.318, 0.498, 0.318)
  const foot = group(hip)
  ball(foot, yellow, 0, 0.101, 0, 0.387, 0.374, 0.39)
  ring(foot, honey, 0, 0.21, 0, 0.173, 0.047)
  ball(foot, plum, 0, -0.058, 0.061, 0.434, 0.167, 0.597)
  ball(foot, honey, 0, 0.013, 0.081, 0.437, 0.251, 0.574)
  return { foot, leg, hip }
}

export function superteam(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.52, 1.514, 0.014, 0.512)
  const suit = lathe(body, purple, 0, 0, 0, [
    [0, 0.342],
    [0.286, 0.38],
    [0.443, 0.476],
    [0.53, 0.614],
    [0.566, 0.852],
    [0.555, 1.12],
    [0.504, 1.334],
    [0.376, 1.494],
    [0, 1.533],
  ])
  suit.scale.z = 0.873
  ball(body, plum, 0, 0.566, 0, 1.043, 0.455, 0.919)
  ring(body, yellow, 0, 0.652, 0, 0.5, 0.082).scale.z *= 0.96
  ring(body, lilac, 0, 1.431, 0, 0.373, 0.092)
  emblem(body)
  const head = group(body, 0, 1.994, 0.067)
  const { eyes, feelers, wink } = helmet(head, !look.hats || look.hats === 'none')
  const arms = sides.map((s) => arm(body, s))
  const feet = sides.map((s) => boot(root, s))
  const hubs = sides.map((s) => wings(body, s))
  const harness = group(body, 0, 1.04, -0.819)
  harness.scale.setScalar(0.9)
  const rack = group(body, 0, 1.55, -1.047)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'superteam')
  let pickup = -Infinity
  return {
    base,
    root,
    arms,
    feet,
    harness,
    rack,
    eyes,
    feelers,
    collect(t) {
      pickup = t
    },
    animate(t, phase, motion, jump, turn) {
      const dt = t - pickup
      const cheer = MathUtils.smoothstep(dt, 0, 0.163) * (1 - MathUtils.smoothstep(dt, 0.253, 0.567))
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const rise = jump + 0.073 * pass ** 2 + 0.017 * Math.sin(t * 3)
      const roll = 0.061 * pass - 0.119 * turn - 0.102 * cheer
      const lean = 0.123 * motion - 0.042 * cheer
      body.position.set(0.66 * roll, rise, -0.6 * lean)
      body.rotation.set(lean, -0.113 * step - 0.085 * cheer, roll, 'YXZ')
      head.rotation.set(
        -0.323 - 0.103 * motion,
        0.072 * Math.sin(1.63 * t) + 0.18 * turn,
        -0.42 * roll - 0.14 * cheer,
        'YXZ',
      )
      const blink = 1 - 0.94 * Math.max(0, Math.cos(t * 2.172 + 1.57)) ** 355
      const closed = MathUtils.smoothstep(cheer, 0.32, 0.8)
      wink.scale.setScalar(Math.max(0.001, closed))
      for (const [i, s] of sides.entries()) {
        eyes[i].scale.setScalar(i ? Math.max(0.001, 1 - closed) : 1)
        eyes[i].scale.y *= blink
        if (feelers[i]) feelers[i].rotation.x = 0.127 * pass + 0.076 * Math.sin(t * 4) + 0.26 * cheer
        const flap = Math.sin(20 * t)
        hubs[i].rotation.set(
          0,
          s * (0.317 + 0.12 * flap - 0.22 * cheer),
          s * (0.026 + 0.046 * flap - 0.21 * cheer),
          'ZYX',
        )
        const { shoulder, elbow } = arms[i]
        shoulder.rotation.set(
          MathUtils.lerp(s * 0.53 * step - 0.11, i ? -0.19 : -0.58, cheer),
          0,
          s * MathUtils.lerp(0.231 + 0.21 * motion + 2.51 * jump, i ? 0.56 : 2.17, cheer),
          'ZXY',
        )
        elbow.rotation.x = -0.24 - 0.02 * cheer
        elbow.rotation.z = s * (i ? -0.34 : 0.78) * cheer
        const { hip, foot, leg } = feet[i]
        hip.position.y = 0.592 + rise
        const lift = Math.max(0, s * pass)
        const reach = s * (0.057 * (1 - motion) + 0.423 * step)
        const height = hip.position.y - (0.142 + jump + 0.266 * lift)
        const stride = Math.atan2(reach, height)
        hip.rotation.x = -stride
        foot.position.y = -Math.hypot(reach, height)
        leg.position.y = 0.5 * foot.position.y
        leg.scale.y = 0.138 - foot.position.y
        foot.rotation.set(stride - 0.62 * lift * s * step, s * 0.136, 0)
      }
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
