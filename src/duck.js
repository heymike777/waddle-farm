import { accessory, dress } from './accessories.js'
import * as T from 'three'
import { group, ball, box, cyl, ring, shade, lathe, line, part } from './toys.js'

const sides = [-1, 1]
const yellow = 0xffce14,
  orange = 0xff8200,
  denim = 0x366ca1
const gloss = (o) => {
  o.finish = 'gloss'
  return o
}
const cloth = (o) => {
  o.finish = 'denim'
  return o
}
// Curve each surface across the bill so its corners meet in a smile.
function bill(head) {
  function shell(color, w, h, d, y, z, bend, peak = 0) {
    const geo = new T.SphereGeometry(1, 36, 22)
    const v = geo.attributes.position
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        k = v.getY(i),
        f = v.getZ(i)
      v.setXYZ(i, w * x, h * k + bend * x * x + peak * Math.exp(-x * x * 7), d * f - 0.048 * x * x)
    }
    geo.computeVertexNormals()
    return part(head, geo, color, 0, y, z)
  }
  shell(0xf76700, 0.222, 0.098, 0.135, -0.208, 0.598, 0.096)
  shell(0x93230a, 0.194, 0.081, 0.109, -0.172, 0.647, 0.063)
  shell(0xff6551, 0.12, 0.038, 0.06, -0.214, 0.704, 0.017)
  gloss(shell(orange, 0.258, 0.054, 0.157, -0.085, 0.642, 0.012, 0.08))
}
function backpack(body, id) {
  if (id === 'none') return
  const pack = group(body)
  const animate = accessory(pack, id)
  pack.position.set(0, 1.029, -0.587)
  const exchange = id === 'exchange'
  pack.scale.x = exchange ? 1 : 1.102
  for (const s of sides) {
    line(
      body,
      exchange ? 0x211c23 : 0x7d390f,
      exchange
        ? [
            [s * 0.3, 1.14, -0.402],
            [s * 0.317, 1.188, -0.132],
            [s * 0.302, 1.125, 0.114],
            [s * 0.258, 1.008, 0.316],
            [s * 0.253, 0.859, 0.408],
            [s * 0.36, 0.645, 0.29],
            [s * 0.454, 0.618, -0.136],
            [s * 0.314, 0.793, -0.43],
          ]
        : [
            [s * 0.34, 1.14, -0.38],
            [s * 0.414, 1.07, 0.062],
            [s * 0.432, 0.92, 0.283],
            [s * 0.451, 0.661, 0.26],
            [s * 0.492, 0.638, -0.315],
            [s * 0.53, 0.793, -0.43],
          ],
      exchange ? 0.039 : 0.054,
    )
  }
  return animate
}
function legs(body) {
  return sides.map((s) => {
    const leg = group(body, s * 0.222, 0.474, 0.022)
    leg.rotation.z = s * 0.09
    const shin = ball(leg, orange, 0, -0.2, 0, 0.19, 0.454, 0.19)
    cloth(ball(leg, denim, 0, -0.018, 0, 0.438, 0.388, 0.514))
    cloth(cyl(leg, 0x417cb3, 0, -0.13, 0, 0.185, 0.126, 1.05))
    ring(leg, 0x4f90ca, 0, -0.186, 0, 0.174, 0.029)
    const foot = group(leg, 0, -0.38, 0)
    foot.rotation.y = s * 0.141
    const web = ball(foot, orange, 0, 0, 0.092, 0.331, 0.164, 0.465)
    web.rotation.x = 0.072
    for (let i = -1; i <= 1; i++)
      ball(foot, orange, 0.102 * i, -0.015, 0.247 - 0.031 * Math.abs(i), 0.165, 0.133, 0.214)
    return { leg, shin, foot }
  })
}
function overalls(body) {
  ball(body, yellow, 0, 0.866, 0, 0.987, 0.928, 0.851)
  const pants = cloth(ball(body, denim, 0, 0.679, 0, 1.049, 0.768, 0.916))
  pants.rotation.x = -0.055
  cloth(box(body, denim, 0, 0.85, 0.348, 0.587, 0.39, 0.2, 0.08))
  const pocket = group(body, 0, 0.751, 0.446)
  pocket.rotation.x = -0.081
  cloth(box(pocket, 0x447cb5, 0, 0, 0, 0.347, 0.231, 0.061, 0.03))
  line(
    pocket,
    0x6ba0ca,
    [
      [-0.162, 0.1, 0.036],
      [0, 0.1, 0.036],
      [0.162, 0.1, 0.036],
    ],
    0.01,
  )
  for (let j = 0; j < 6; j++) ball(pocket, 0xffdb94, (j - 2.5) * 0.05, -0.083, 0.032, 0.029, 0.009, 0.009)
  const wings = []
  for (const s of sides) {
    for (let i = 0; i < 3; i++)
      ball(pocket, 0xffdb94, s * 0.143, i * 0.05 - 0.042, 0.032, 0.009, 0.028, 0.009)
    cloth(
      line(
        body,
        denim,
        [
          [s * 0.244, 0.916, 0.381],
          [s * 0.28, 1.052, 0.318],
          [s * 0.293, 1.178, 0.128],
          [s * 0.32, 1.193, -0.162],
          [s * 0.343, 1.03, -0.362],
        ],
        0.069,
      ),
    )
    const button = group(body, s * 0.241, 0.958, 0.452)
    button.rotation.x = 0.06
    gloss(ball(button, 0xffb21e, 0, 0, 0, 0.154, 0.157, 0.068))
    ring(button, 0xffd859, 0, 0, 0.019, 0.058, 0.009).rotation.x = 0
    ball(button, 0xffedb5, -0.015, 0.016, 0.039, 0.037, 0.04, 0.015)
    const wing = group(body, s * 0.477, 1.042, 0.092)
    wings.push(wing)
    ball(wing, yellow, s * 0.071, -0.084, 0.116, 0.325, 0.42, 0.377).rotation.x = -0.58
    ball(wing, 0xffd41c, s * 0.009, -0.092, 0.27, 0.304, 0.318, 0.261)
    for (let i = 0; i < 3; i++)
      ball(wing, yellow, -s * (0.057 - 0.021 * i), 0.002 - 0.076 * i, 0.321, 0.202, 0.119, 0.149).rotation.z =
        0.22 * s
  }
  return wings
}
// High-visibility dock uniform. The hard hat yields to an equipped hat.
export function loader(parent, look = { hats: 'none', backpacks: 'crate' }) {
  return duck(parent, look, true)
}
function uniform(body, head, hardHat) {
  const safety = 0xff6713
  const stripe = 0xffef92
  if (hardHat) {
    const helmet = group(head, 0, 0.299, 0)
    gloss(
      lathe(helmet, safety, 0, 0, 0, [
        [0, -0.047],
        [0.606, -0.047],
        [0.63, -0.019],
        [0.61, 0.065],
        [0.516, 0.245],
        [0.37, 0.356],
        [0.164, 0.413],
        [0, 0.42],
      ]),
    ).scale.z = 0.944
    gloss(ball(helmet, safety, 0, -0.026, 0.229, 1.336, 0.109, 1.038))
    box(helmet, 0xff8821, 0, 0.277, -0.024, 0.201, 0.343, 0.772, 0.094)
    for (const s of sides) box(helmet, 0xe85209, s * 0.203, 0.264, -0.04, 0.062, 0.249, 0.675, 0.03)
    const badge = group(helmet, 0, 0.137, 0.552)
    badge.rotation.x = -0.446
    box(badge, 0x21345a, 0, 0, 0, 0.323, 0.208, 0.069)
    box(badge, stripe, -0.04, 0.019, 0.036, 0.139, 0.089, 0.02)
    box(badge, stripe, 0.074, 0.002, 0.036, 0.067, 0.059, 0.02)
    for (const s of sides) ball(badge, 0xffffff, s * 0.067, -0.045, 0.045, 0.041)
  }
  lathe(body, safety, 0, 0, 0, [
    [0, 0.529],
    [0.552, 0.55],
    [0.568, 0.83],
    [0.546, 1.034],
    [0.395, 1.211],
    [0, 1.228],
  ]).scale.z = 0.95
  for (const s of sides) {
    const strip = group(body, s * 0.25, 0.899, 0.458)
    strip.rotation.y = s * 0.438
    box(strip, stripe, 0, 0, 0, 0.104, 0.466, 0.047)
    box(strip, 0xffffff, 0, 0, 0.024, 0.051, 0.452, 0.021)
  }
  cyl(body, stripe, 0, 0.677, 0, 0.577, 0.099).scale.z = 0.961
  box(body, 0x263859, 0, 0.849, 0.542, 0.072, 0.563, 0.037)
}
export function duck(parent, look = { hats: 'straw', backpacks: 'crate' }, dock = false) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 1.941, 1.24, 0.015, 0.59)
  const harness = group(body)
  const packMotion = backpack(harness, look.backpacks)
  const feet = legs(root),
    wings = overalls(body)
  const rack = group(body, 0, 1.61, -0.84)
  const head = group(body, 0, 1.638, 0.036)
  // A soft pear shape gives the cheeks a single continuous silhouette.
  const face = lathe(head, yellow, 0, 0, 0, [
    [0, -0.532],
    [0.16, -0.52],
    [0.322, -0.493],
    [0.465, -0.435],
    [0.57, -0.344],
    [0.628, -0.238],
    [0.647, -0.121],
    [0.633, 0.019],
    [0.596, 0.149],
    [0.531, 0.268],
    [0.437, 0.371],
    [0.318, 0.442],
    [0.189, 0.481],
    [0, 0.5],
  ])
  face.scale.z = 0.905
  face.finish = 'down'
  const eyes = []
  for (const s of sides) {
    const eye = group(head, s * 0.272, 0.004, 0.518)
    eye.rotation.y = 0.432 * s
    eyes.push(eye)
    gloss(ball(eye, 0x231312, 0, 0, 0, 0.144, 0.192, 0.088))
    ball(eye, 0xffffff, -0.017, 0.043, 0.039, 0.038)
    ball(eye, 0xffebce, 0.017, -0.053, 0.033, 0.014)
    const brow = group(head, 0.271 * s, 0.162, 0.477)
    brow.rotation.y = s * 0.46
    line(
      brow,
      0x96511b,
      [
        [-0.079 * s, -0.018, 0.018],
        [0, -0.006, 0.018],
        [0.082 * s, 0.04, 0.006],
      ],
      0.019,
    )
    for (const k of sides)
      ball(brow, 0x96511b, k * 0.08 * s, k > 0 ? 0.04 : -0.018, k > 0 ? 0.006 : 0.018, 0.038)
  }
  bill(head)
  if (dock) uniform(body, head, !look.hats || look.hats === 'none')
  const wear = dress(root, head, look, 'duck')
  return {
    base,
    root,
    rack,
    harness,
    arms: wings.map((shoulder) => ({ shoulder })),
    feet,
    animate(t, phase, motion, jump, turn) {
      const step = Math.sin(phase)
      const swing = Math.cos(phase)
      const breath = Math.sin(3 * t)
      // Shift the weight onto the planted foot. Both feet pass low at handoff.
      const sway = motion * 0.45
      const weight = -Math.cos(phase - 0.18) * sway
      const bounce = motion * (0.008 + 0.078 * swing * swing)
      const roll = 0.019 * Math.sin(t * 2) * (1 - motion) - 0.165 * weight - 0.09 * turn
      const pitch = motion * (0.112 + 0.021 * Math.sin(2 * phase))
      const blink = 1 - 0.94 * Math.pow(Math.max(0, Math.cos(1.93 * t + 2.6)), 530)
      for (const eye of eyes) eye.scale.y = blink
      // Roll around the hips, leaving the feet free to plant on the ground.
      body.position.set(0.103 * weight + roll * 0.66, 0.007 + 0.012 * breath + bounce + jump, -pitch * 0.66)
      body.rotation.set(pitch, 0.105 * step * sway, roll, 'YXZ')
      head.rotation.set(
        -0.493 - 0.075 * motion + 0.021 * breath + 0.02 * motion * Math.cos(2 * phase - 0.52),
        0.072 * Math.sin(t * 1.63) * (1 - motion) + 0.16 * turn - 0.083 * step * sway,
        0.047 - roll * 0.55 - 0.045 * step * sway,
        'YXZ',
      )
      packMotion?.(t)
      wear(t, phase, motion)
      for (const [i, s] of sides.entries()) {
        const { leg, shin, foot } = feet[i]
        const lift = Math.max(0, s * swing)
        const reach = s * step
        const stride = s * 0.416 * (1 - motion) + reach * motion * 0.79 + jump * 0.8
        leg.position.set(
          s * 0.222 + weight * 0.064,
          0.474 + bounce * 0.55 + jump,
          0.022 + reach * motion * 0.103,
        )
        leg.rotation.set(-stride, 0, s * (0.09 + 0.29 * lift * motion))
        // Solve for ankle height separately so the supporting sole stays flat.
        const ankle = 0.103 + jump + 0.26 * motion * lift
        foot.position.y = (ankle - leg.position.y) / (Math.cos(stride) * Math.cos(leg.rotation.z))
        shin.position.y = foot.position.y * 0.5
        shin.scale.y = 0.08 - foot.position.y
        foot.rotation.set(
          stride - 0.04 - 0.81 * reach * lift * motion,
          s * (0.141 + 0.26 * lift * motion),
          -leg.rotation.z,
          'ZXY',
        )
        wings[i].rotation.x = s * 0.31 * step * motion
        wings[i].rotation.z = 0.036 * breath + s * (motion * (0.16 + 0.22 * lift) + 0.44 * jump)
      }
    },
  }
}
