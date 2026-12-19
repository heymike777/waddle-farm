import { MathUtils, SphereGeometry } from 'three'
import { accessory, dress } from './accessories.js'
import { ball, box, cyl, geometry, group, lathe, line, part, ring, shade } from './toys.js'

const sides = [-1, 1]
const skin = 0xf6b07f
const beard = 0x41292a
const ink = 0x1e1721
const jersey = 0x222334
const shorts = 0x171929
const red = 0xd32641
const ivory = 0xfff9f1
const silver = 0xd6e0ed

function grin(head) {
  const mouth = group(head, 0, -0.235, 0.565)
  mouth.rotation.x = 0.272
  for (const [color, y, z, width, height] of [
    [0x51202b, 0, 0, 0.373, 0.118],
    [ivory, 0.015, 0.029, 0.317, 0.068],
  ]) {
    const arc = geometry('simon-grin-' + color, () => {
      const mesh = new SphereGeometry(0.5, 28, 14)
      const v = mesh.attributes.position
      for (let i = 0; i < v.count; i++) {
        const x = width * v.getX(i)
        v.setXYZ(i, x, height * v.getY(i) + 1.08 * x * x, 0.059 * v.getZ(i) - 0.86 * x * x)
      }
      mesh.computeVertexNormals()
      return mesh
    })
    part(mouth, arc, color, 0, y, z)
  }
  return mouth
}

function portrait(head) {
  // A broad jaw narrows to the bottom of the beard.
  const face = lathe(head, skin, 0, 0, 0, [
    [0, -0.669],
    [0.21, -0.631],
    [0.353, -0.552],
    [0.477, -0.441],
    [0.549, -0.306],
    [0.581, -0.179],
    [0.601, -0.035],
    [0.61, 0.156],
    [0.584, 0.319],
    [0.523, 0.443],
    [0.412, 0.549],
    [0.255, 0.619],
    [0.109, 0.649],
    [0, 0.655],
  ])
  face.scale.z = 0.938
  face.finish = 'simonFace'
  const eyes = []
  for (const s of sides) {
    ball(head, skin, s * 0.588, -0.066, 0.018, 0.222, 0.326, 0.219)
    ball(head, 0xda805d, s * 0.626, -0.063, 0.104, 0.099, 0.176, 0.065)
    const eye = group(head, s * 0.231, 0.035, 0.525)
    eye.rotation.y = 0.382 * s
    ball(eye, ink, 0, 0, 0, 0.165, 0.183, 0.062)
    ball(eye, 0x538396, 0, -0.005, 0.014, 0.134, 0.152, 0.051)
    ball(eye, ink, 0, 0.005, 0.033, 0.104, 0.116, 0.028)
    ball(eye, 0xffffff, -0.026, 0.036, 0.047, 0.044).finish = 'aether'
    eyes.push(eye)
    const brow = group(head, s * 0.24, 0.201, 0.507)
    brow.rotation.set(-0.161, s * 0.417, s * 0.107, 'YXZ')
    line(
      brow,
      beard,
      [
        [-0.128 * s, -0.013, -0.012],
        [-0.045 * s, 0.009, 0],
        [0.047 * s, 0.012, 0],
        [0.125 * s, -0.012, -0.014],
      ],
      0.033,
    )
    ball(brow, beard, -0.128 * s, -0.013, -0.012, 0.066)
    ball(brow, beard, 0.125 * s, -0.012, -0.014, 0.066)
    const whisker = group(head, s * 0.116, -0.15, 0.549)
    whisker.rotation.set(0.16, 0.259 * s, -s * 0.287, 'YXZ')
    ball(whisker, beard, 0, 0, 0, 0.281, 0.091, 0.08)
  }
  ball(head, 0xef996b, 0, -0.07, 0.561, 0.158, 0.115, 0.106)
  return { eyes, mouth: grin(head) }
}

function tank(body) {
  const top = lathe(body, jersey, 0, 0, 0, [
    [0, 0.539],
    [0.422, 0.539],
    [0.542, 0.575],
    [0.566, 0.668],
    [0.555, 0.878],
    [0.589, 1.086],
    [0.692, 1.328],
    [0.713, 1.477],
    [0.653, 1.591],
    [0.431, 1.668],
    [0, 1.681],
  ])
  top.scale.z = 0.779
  top.finish = 'simonJersey'
  for (const s of sides) {
    line(
      body,
      silver,
      [
        [s * 0.296, 1.616, 0.267],
        [s * 0.263, 1.543, 0.473],
        [s * 0.149, 1.45, 0.556],
        [0, 1.361, 0.559],
      ],
      0.012,
    ).finish = 'gloss'
  }
  const pendant = group(body, 0, 1.258, 0.553)
  ring(pendant, silver, 0, 0.092, 0, 0.021, 0.009).rotation.x = 0
  for (const i of [-1, 0, 1]) {
    const bar = box(pendant, silver, 0, i * 0.056, 0, 0.226, 0.044, 0.032, 0.006)
    bar.finish = 'gloss'
    bar.matrixAutoUpdate = false
    bar.updateMatrix()
    bar.matrix.elements[4] = (i === 0 ? -1 : 1) * bar.scale.y
  }
}

function arm(body, s) {
  const shoulder = group(body, s * 0.702, 1.456, 0.013)
  ball(shoulder, skin, 0, -0.055, 0, 0.571, 0.564, 0.566)
  const biceps = ball(shoulder, skin, s * 0.014, -0.308, 0.061, 0.48, 0.55, 0.461)
  ball(shoulder, skin, 0, -0.357, -0.057, 0.394, 0.594, 0.373)
  const elbow = group(shoulder, 0, -0.572, 0)
  lathe(elbow, skin, 0, 0, 0, [
    [0, -0.562],
    [0.117, -0.532],
    [0.137, -0.476],
    [0.158, -0.356],
    [0.19, -0.224],
    [0.199, -0.148],
    [0.186, -0.05],
    [0.177, 0.018],
    [0.154, 0.089],
    [0.1, 0.147],
    [0, 0.177],
  ])
  const hand = group(elbow, 0, -0.56, 0.01)
  ball(hand, skin, 0, 0, 0, 0.346, 0.34, 0.372)
  for (const i of [-1, 0, 1]) {
    ball(hand, skin, -s * 0.055, -0.075, 0.088 * i, 0.247, 0.211, 0.126)
  }
  ball(hand, skin, -s * 0.132, 0.047, 0.093, 0.162, 0.232, 0.153).rotation.z = -s * 0.456
  return { shoulder, biceps, elbow, hand }
}

function leg(root, s) {
  const hip = group(root, s * 0.303, 0.687, 0)
  cyl(hip, shorts, 0, -0.105, 0, 0.243, 0.344, 1.023)
  ring(hip, jersey, 0, -0.267, 0, 0.226, 0.018)
  const calf = ball(hip, skin, 0, -0.327, 0, 0.3, 0.392, 0.3)
  const foot = group(hip)
  const sock = cyl(hip, ivory, 0, 0, 0, 0.161, 0.247)
  box(foot, ivory, 0, -0.085, 0.059, 0.451, 0.125, 0.6, 0.062)
  box(foot, shorts, 0, 0.013, 0.059, 0.458, 0.234, 0.601, 0.116)
  for (const z of [0.156, 0.226]) box(foot, 0x525360, 0, 0.126, z, 0.202, 0.03, 0.044, 0.013)
  return { hip, calf, foot, sock }
}

export function simon(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.911, 1.548, 0.014, 0.55)
  ball(body, shorts, 0, 0.6, 0, 1.117, 0.454, 0.821)
  tank(body)
  const head = group(body, 0, 2.197, 0.044)
  const { eyes, mouth } = portrait(head)
  const arms = sides.map((s) => arm(body, s))
  const feet = sides.map((s) => leg(root, s))
  const harness = group(body, 0, 1.09, -0.797)
  harness.scale.setScalar(0.91)
  const rack = group(body, 0, 1.666, -1.03)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'simon')
  const hold = 0.36
  const lower = 0.32
  let flexStart = -Infinity
  let releaseAt = -Infinity
  let lastPickup = -Infinity
  return {
    base,
    root,
    arms,
    feet,
    harness,
    rack,
    mouth,
    collect(t) {
      // One flex per row. Extend the hold briefly, but never rewind a moving arm.
      if (t >= releaseAt + lower && t - lastPickup >= hold) {
        flexStart = t
        releaseAt = t + hold
      } else if (t <= releaseAt) {
        releaseAt = Math.min(t + hold, flexStart + 0.68)
      }
      lastPickup = t
    },
    animate(t, phase, motion, jump, turn) {
      const flex =
        MathUtils.smoothstep(t - flexStart, 0, 0.21) * (1 - MathUtils.smoothstep(t - releaseAt, 0, lower))
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const rise = jump + 0.073 * pass ** 2 + 0.016 * Math.sin(t * 3)
      const roll = 0.049 * pass - 0.106 * turn + 0.009 * Math.sin(t * 2)
      const lean = 0.115 * motion - 0.056 * flex
      body.position.set(0.691 * roll, rise, -0.61 * lean)
      body.rotation.set(lean, -0.114 * step, roll, 'YXZ')
      head.rotation.set(
        -0.289 - 0.089 * motion + 0.069 * flex,
        0.078 * Math.sin(t * 1.52) + 0.201 * turn,
        -0.493 * roll,
        'YXZ',
      )
      const blink = 1 - 0.936 * Math.max(0, Math.sin(t * 2.35)) ** 362
      for (const eye of eyes) eye.scale.y = blink * (1 - 0.235 * flex)
      mouth.scale.set(0.84 + 0.27 * flex, 0.626 + 0.538 * flex, 1)
      for (const [i, s] of sides.entries()) {
        const { shoulder, elbow, biceps } = arms[i]
        shoulder.rotation.set(
          MathUtils.lerp(s * 0.481 * step + 0.016, -0.043, flex),
          0,
          s * MathUtils.lerp(0.516 + 0.067 * motion + 2.235 * jump, 1.872, flex),
          'ZXY',
        )
        // Curl the forearms forward before spreading the elbows so the fists stay in frame.
        elbow.rotation.set(
          MathUtils.lerp(-0.823 - 0.055 * Math.sin(t * 3), 0.109, flex) - 3.2 * flex * (1 - flex),
          0,
          s * MathUtils.lerp(-0.311, 1.349, 1 - (1 - flex) ** 2),
        )
        biceps.scale.x = 0.48 + 0.103 * flex
        biceps.position.x = s * (0.014 + 0.061 * flex)
        const { hip, foot, calf, sock } = feet[i]
        hip.position.y = 0.687 + rise
        const lift = Math.max(0, s * pass)
        const reach = s * (0.066 * (1 - motion) + 0.434 * step)
        const height = hip.position.y - (0.148 + jump + 0.27 * lift)
        const stride = Math.atan2(reach, height)
        hip.rotation.x = -stride
        foot.position.y = -Math.hypot(reach, height)
        sock.position.y = foot.position.y + 0.092
        calf.position.y = (foot.position.y - 0.147) * 0.5
        calf.scale.y = 0.112 - foot.position.y
        foot.rotation.set(stride - 0.591 * lift * s * step, s * 0.15, 0)
      }
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
