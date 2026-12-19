import { Color, Float32BufferAttribute, MathUtils } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, box, group, lathe, line, part, ring, shade } from './toys.js'
import { tailTube } from './tail.js'

const sides = [-1, 1]
const cream = 0xfff6df,
  ginger = 0xf88a33,
  cocoa = 0x381627

function face(head, hats) {
  const skull = lathe(head, cream, 0, 0, 0, [
    [0, -0.478],
    [0.192, -0.465],
    [0.386, -0.433],
    [0.561, -0.37],
    [0.66, -0.28],
    [0.711, -0.172],
    [0.717, -0.048],
    [0.693, 0.08],
    [0.64, 0.211],
    [0.539, 0.338],
    [0.401, 0.439],
    [0.203, 0.511],
    [0, 0.537],
  ])
  skull.scale.z = 0.856
  skull.finish = 'marmalade'
  const eyes = [],
    ears = [],
    cheeks = []
  for (const s of sides) {
    const ear = group(head, s * 0.443, 0.235, -0.047)
    ears.push(ear)
    const outer = lathe(ear, ginger, 0, 0, 0, [
      [0, -0.176],
      [0.234, -0.13],
      [0.241, -0.044],
      [0.21, 0.084],
      [0.143, 0.26],
      [0.074, 0.391],
      [0.042, 0.427],
      [0, 0.444],
    ])
    outer.scale.z = 0.683
    outer.finish = 'tabbyEar'
    const eye = group(head, s * 0.306, 0.068, 0.536)
    eye.rotation.set(-0.169, 0.401 * s, 0, 'YXZ')
    eyes.push(eye)
    ball(eye, 0x291329, 0, 0, 0, 0.227, 0.268, 0.095).finish = 'tabbyEye'
    ball(eye, 0xffffff, -0.027, 0.047, 0.042, 0.073, 0.073, 0.031).finish = 'aether'
    ball(eye, 0xfff7ce, 0.035, -0.039, 0.045, 0.028).finish = 'aether'
    const cheek = group(head, s * 0.133, -0.124, 0.551)
    cheeks.push(cheek)
    ball(cheek, cream, 0, 0, 0, 0.342, 0.218, 0.173)
    for (const j of [0, 1]) {
      const whisker = group(head, s * 0.465, -0.137 - j * 0.077, 0.452)
      whisker.rotation.z = s * (0.143 - 0.32 * j)
      ball(whisker, 0x773c2a, 0.109 * s, 0, 0, 0.356, 0.025, 0.023)
    }
  }
  const nose = lathe(head, 0xe76469, 0, -0.069, 0.651, [
    [0, -0.058],
    [0.035, -0.036],
    [0.075, 0.008],
    [0.071, 0.029],
    [0.046, 0.043],
    [0, 0.045],
  ])
  nose.scale.z = 0.6
  ball(head, 0xffc7b1, -0.023, -0.05, 0.691, 0.032, 0.015, 0.013)
  const jaw = group(head, 0, -0.159, 0.591)
  ball(jaw, cream, 0, -0.204, -0.134, 0.647, 0.575, 0.352)
  ball(jaw, cocoa, 0, -0.196, 0, 0.563, 0.493, 0.148)
  ball(jaw, 0xff6478, 0, -0.33, 0.056, 0.327, 0.164, 0.052)
  for (const s of sides) {
    lathe(jaw, 0xffffff, 0.151 * s, -0.035, 0.051, [
      [0, -0.085],
      [0.022, -0.066],
      [0.035, 0.009],
      [0, 0.017],
    ])
  }
  const smile = group(head, 0, -0.147, 0.636)
  line(
    smile,
    cocoa,
    [
      [-0.114, -0.013, -0.012],
      [-0.056, -0.045, 0],
      [0, 0, 0.009],
      [0.056, -0.045, 0],
      [0.114, -0.013, -0.012],
    ],
    0.012,
  )
  const bare = !hats || hats === 'none'
  function pose(t, phase, motion, open) {
    const blink = 1 - 0.93 * Math.max(0, Math.cos(t * 2.091 + 2.6)) ** 390
    jaw.scale.set(0.36 + 0.64 * open, 0.044 + 0.956 * open, 0.5 + 0.5 * open)
    jaw.position.z = 0.595 + 0.022 * open
    smile.scale.setScalar(Math.max(0.001, 1 - open * 4))
    for (const [i, s] of sides.entries()) {
      eyes[i].scale.y = blink * (1 + 0.096 * open)
      ears[i].rotation.z =
        -s * ((bare ? 0.323 : 0.972) + 0.086 * open + 0.08 * motion * Math.sin(phase * 2 + s))
      cheeks[i].position.set(s * (0.133 + 0.121 * open), -0.124 + 0.018 * open, 0.551 - 0.049 * open)
    }
  }
  return { jaw, pose }
}

function tail(body) {
  const { mesh, wag } = tailTube(
    1.45,
    (u) => (0.106 + 0.038 * u) * (1 - MathUtils.smoothstep(u, 0.885, 1)),
    0.102,
    (link, center, follow, t, phase, motion, jump, turn) => {
      const u = link.u
      const curl = MathUtils.smoothstep(u, 0.46, 0.99)
      const yaw =
        (0.928 + 0.385 * Math.sin(t * 2.6 - 2 * u)) * (1 - motion) +
        motion * (0.33 * Math.sin(phase - 3 * u) - 0.41 * turn)
      const pitch = -0.413 + curl * (2.61 - 1.28 * motion + 0.215 * Math.sin(t * 4.2) + jump)
      link.yaw += (yaw * MathUtils.smoothstep(u, 0, 0.24) - link.yaw) * follow
      link.pitch += (pitch - link.pitch) * follow
    },
  )
  const { uv } = mesh.attributes
  const colors = new Float32BufferAttribute(new Float32Array(uv.count * 3), 3)
  const shade = new Color()
  for (let i = 0; i < uv.count; i++) {
    const u = 1 - uv.getY(i)
    shade.setHex(u > 0.81 ? cream : Math.cos(u * 24) < -0.4 ? 0xb44c22 : ginger)
    colors.setXYZ(i, shade.r, shade.g, shade.b)
  }
  mesh.setAttribute('color', colors)
  part(body, mesh, 0xffffff, 0, 0.526, -0.287).finish = 'stripedTail'
  return wag
}

export function popcat(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.127, 1.42, 0.015, 0.56)
  ball(body, ginger, 0, 0.882, 0, 1.061, 1.196, 0.936)
  ball(body, cream, 0, 0.844, 0.174, 0.863, 1.004, 0.692)
  const head = group(body, 0, 1.75, 0.069)
  const { jaw, pose } = face(head, look.hats)
  const collar = ring(body, 0x00bca3, 0, 1.229, 0, 0.437, 0.079)
  collar.scale.y *= 0.935
  ball(body, 0xffb521, 0, 1.144, 0.447, 0.215).finish = 'gloss'
  ball(body, cocoa, 0, 1.114, 0.549, 0.049)
  const wag = tail(body)
  const arms = sides.map((s) => {
    const shoulder = group(body, s * 0.446, 1.164, 0.121)
    ball(shoulder, ginger, 0, -0.195, 0, 0.273, 0.636, 0.276)
    const paw = group(shoulder, 0, -0.479, 0.064)
    ball(paw, cream, 0, 0, 0, 0.32, 0.334, 0.36)
    ball(paw, cream, -s * 0.116, 0.042, 0.098, 0.156)
    return { shoulder }
  })
  const feet = sides.map((s) => {
    const hip = group(root, s * 0.204, 0.566, 0)
    const shin = ball(hip, ginger, 0, -0.2, 0, 0.318, 0.568, 0.335)
    const foot = group(hip)
    ball(foot, cream, 0, 0, 0.062, 0.358, 0.263, 0.457)
    for (const j of [-1, 0, 1]) ball(foot, cream, j * 0.087, -0.029, 0.217, 0.151, 0.185, 0.186)
    return { hip, shin, foot }
  })
  const harness = group(body, 0, 1.069, -0.678)
  harness.scale.setScalar(0.91)
  if (look.backpacks !== 'none') box(harness, 0x634130, 0, 0, 0.279, 0.533, 0.46, 0.212, 0.05)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'popcat')
  const rack = group(body, 0, 1.639, -0.873)
  const gesture = harvestGesture()
  let lastPop = -Infinity
  return {
    base,
    root,
    rack,
    feet,
    harness,
    arms,
    jaw,
    collect(t) {
      gesture.collect(t)
      lastPop = t
    },
    animate(t, phase, motion, jump, turn) {
      const stretch = gesture.amount(t)
      const dt = t - lastPop
      const open = MathUtils.smoothstep(dt, 0, 0.064) * (1 - MathUtils.smoothstep(dt, 0.125, 0.296))
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const breath = Math.sin(t * 3.1)
      const rise = jump + 0.077 * pass * pass + 0.013 * breath
      const roll = 0.049 * pass - 0.111 * turn + 0.017 * Math.sin(t * 1.98)
      const pitch = 0.115 * motion
      body.position.set(0.66 * roll, rise, -0.66 * pitch)
      body.rotation.set(pitch, -0.102 * step, roll, 'YXZ')
      head.rotation.set(
        -0.373 - 0.092 * motion - 0.082 * stretch + 0.018 * breath,
        0.084 * Math.sin(t * 1.74) + 0.186 * turn,
        -0.54 * roll,
        'YXZ',
      )
      pose(t, phase, motion, open)
      wag(t, phase, motion, jump, turn)
      for (const [i, s] of sides.entries()) {
        arms[i].shoulder.rotation.set(
          0.746 * s * step - 0.39 - 0.04 * breath,
          0,
          s * (0.259 + 0.184 * motion + 3.16 * jump + 0.192 * stretch),
          'ZXY',
        )
        const { hip, shin, foot } = feet[i]
        hip.position.y = 0.566 + rise
        const lift = Math.max(0, s * pass)
        const height = hip.position.y - (0.133 + jump + 0.266 * lift)
        const reach = s * (0.063 * (1 - motion) + 0.399 * step)
        const stride = Math.atan2(reach, height)
        hip.rotation.x = -stride
        foot.position.y = -Math.hypot(reach, height)
        shin.position.y = foot.position.y * 0.5
        shin.scale.y = 0.139 - foot.position.y
        foot.rotation.set(stride - 0.68 * lift * s * step, s * 0.136, 0)
      }
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
