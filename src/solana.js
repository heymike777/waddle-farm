import { BoxGeometry, MathUtils } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, box, geometry, group, lathe, line, part, ring, shade } from './toys.js'
import { tailTube } from './tail.js'

const sides = [-1, 1]
const ink = 0x19152d
const violet = 0x9845ff
const mint = 0x14f1b1
const snow = 0xfffaff
const jacket = 0x25203e

function ears(head, covered) {
  const profile = [
    [0, -0.15],
    [0.238, -0.112],
    [0.27, -0.012],
    [0.26, 0.108],
    [0.211, 0.268],
    [0.128, 0.444],
    [0.063, 0.551],
    [0.035, 0.576],
    [0, 0.584],
  ]
  return sides.map((s) => {
    const ear = group(head, s * (covered ? 0.565 : 0.454), covered ? 0.142 : 0.302, -0.054)
    ear.rotation.y = 0.13 * s
    if (covered) ear.scale.set(0.66, 0.57, 0.74)
    const outer = lathe(ear, violet, 0, 0, 0, profile)
    outer.scale.z = 0.72
    outer.finish = 'aurora'
    lathe(ear, ink, 0, 0.043, 0.088, profile).scale.set(0.676, 0.69, 0.458)
    lathe(ear, snow, 0, 0.016, 0.162, profile).scale.set(0.459, 0.388, 0.26)
    return ear
  })
}

function face(head) {
  lathe(head, snow, 0, 0, 0, [
    [0, -0.493],
    [0.203, -0.472],
    [0.405, -0.413],
    [0.568, -0.333],
    [0.671, -0.239],
    [0.703, -0.118],
    [0.689, 0.039],
    [0.645, 0.188],
    [0.55, 0.327],
    [0.412, 0.442],
    [0.217, 0.522],
    [0, 0.547],
  ]).scale.z = 0.865
  const eyes = []
  for (const s of sides) {
    // Swept cheek tufts keep the fox silhouette visible below a hat.
    for (const j of [0, 1]) {
      const tuft = lathe(head, snow, s * (0.515 - j * 0.041), -0.134 - j * 0.122, 0.046, [
        [0, -0.156],
        [0.173, -0.094],
        [0.185, 0.006],
        [0.136, 0.121],
        [0.068, 0.226],
        [0.022, 0.306],
        [0, 0.314],
      ])
      tuft.rotation.z = -s * (1.304 + j * 0.347)
      tuft.scale.set(0.91, 1 - j * 0.21, 1.42)
    }
    const eye = group(head, 0.289 * s, 0.022, 0.546)
    eye.rotation.set(-0.109, 0.401 * s, 0, 'YXZ')
    eyes.push(eye)
    ball(eye, ink, 0, 0, 0, 0.227, 0.268, 0.098).finish = 'tabbyEye'
    ball(eye, snow, -0.027, 0.049, 0.041, 0.077, 0.079, 0.038).finish = 'aether'
    ball(eye, 0x93fff2, 0.041, -0.023, 0.047, 0.033).finish = 'aether'
    const brow = ball(head, 0x594177, s * 0.268, 0.209, 0.493, 0.134, 0.047, 0.049)
    brow.rotation.set(-0.25, 0.425 * s, s * 0.105, 'YXZ')
    const blush = ball(head, 0xff88a9, s * 0.417, -0.121, 0.488, 0.175, 0.082, 0.036)
    blush.rotation.y = 0.602 * s
    ball(head, snow, s * 0.095, -0.137, 0.565, 0.367, 0.247, 0.234)
    line(
      head,
      ink,
      [
        [0, -0.146, 0.683],
        [s * 0.05, -0.183, 0.679],
        [s * 0.107, -0.181, 0.678],
        [s * 0.133, -0.152, 0.678],
      ],
      0.012,
    )
  }
  const nose = lathe(head, ink, 0, -0.086, 0.674, [
    [0, -0.063],
    [0.036, -0.048],
    [0.093, 0.007],
    [0.085, 0.038],
    [0.05, 0.051],
    [0, 0.053],
  ])
  nose.scale.z = 0.737
  ball(head, 0xd7cbff, -0.024, -0.062, 0.738, 0.044, 0.018, 0.013)
  const mouth = group(head, 0, -0.163, 0.633)
  ball(mouth, ink, 0, -0.048, 0, 0.19, 0.165, 0.075)
  ball(mouth, 0xff748c, 0, -0.093, 0.029, 0.121, 0.061, 0.025)
  return { eyes, mouth }
}

function brush(body) {
  const smooth = MathUtils.smoothstep
  const { mesh, wag } = tailTube(
    1.65,
    (u) => (0.084 + 0.189 * smooth(u, 0.14, 0.56)) * Math.sqrt(1 - smooth(u, 0.63, 1)),
    0.09,
    (link, center, follow, t, phase, motion, jump, turn) => {
      const u = link.u
      // Slip under the pack before curling up at the side of the jacket.
      const sweep = 1.55 + 0.26 * Math.sin(2.84 * t - 2 * u)
      const stride = 0.56 * Math.sin(phase - 2.85 * u) - 0.58 * turn
      const yaw = MathUtils.lerp(sweep, stride, motion) * smooth(u, 0, 0.26)
      const curl = 1.79 - 1.17 * motion + 0.27 * Math.sin(3 * t - 3 * u) + jump
      const pitch = -0.414 * (1 - smooth(u, 0, 0.37)) + curl * smooth(u, 0.44, 0.93)
      link.yaw += (yaw - link.yaw) * follow
      link.pitch += (pitch - link.pitch) * follow
    },
  )
  part(body, mesh, violet, 0, 0.502, -0.318).finish = 'foxTail'
  return wag
}

function badge(body) {
  return [0xaf48ff, 0x4aa6ff, mint].map((color, i) => {
    // Curve the sheared stripes around the chest, including their flashing overlays.
    const middle = i === 1
    const bar = geometry('solana-stripe-' + middle, () => {
      const mesh = new BoxGeometry(0.403, 0.099, 0.028, 12, 2)
      const p = mesh.attributes.position
      for (let j = 0; j < p.count; j++) {
        const x = p.getX(j) + (middle ? -1 : 1) * p.getY(j)
        p.setXYZ(j, x, p.getY(j), p.getZ(j) - 0.846 * x * x)
      }
      return mesh
    })
    const stripe = group(body, 0, 0.875 + (i - 1) * 0.135, [0.478, 0.477, 0.46][i])
    stripe.rotation.x = [0.075, -0.123, -0.186][i]
    part(stripe, bar, color, 0, 0, 0).finish = 'aether'
    const flash = part(stripe, bar, snow, 0, 0, 0.006)
    flash.finish = 'aether'
    stripe.flash = flash
    return stripe
  })
}

export function solana(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.1, 1.43, 0.014, 0.53)
  ball(body, ink, 0, 0.547, 0, 0.864, 0.524, 0.711)
  lathe(body, jacket, 0, 0.887, 0, [
    [0, -0.425],
    [0.389, -0.407],
    [0.477, -0.373],
    [0.521, -0.235],
    [0.536, -0.07],
    [0.506, 0.149],
    [0.418, 0.333],
    [0.301, 0.42],
    [0, 0.443],
  ]).scale.z = 0.897
  ring(body, violet, 0, 0.543, 0, 0.489, 0.036).scale.y *= 0.897
  ball(body, 0x41385e, 0, 1.217, -0.191, 1.135, 0.514, 0.751)
  for (const s of sides) {
    line(
      body,
      0x71678e,
      [
        [s * 0.205, 1.278, 0.245],
        [s * 0.249, 1.204, 0.315],
        [s * 0.282, 1.139, 0.342],
        [s * 0.298, 1.036, 0.384],
      ],
      0.017,
    )
    ball(body, s === 1 ? mint : violet, s * 0.298, 1.036, 0.384, 0.05, 0.079, 0.052)
  }
  const stripes = badge(body)
  const head = group(body, 0, 1.815, 0.049)
  const { eyes, mouth } = face(head)
  const covered = look.hats && look.hats !== 'none' && look.hats !== 'crown'
  const tufts = ears(head, covered)
  const wag = brush(body)
  const arms = sides.map((s) => {
    const shoulder = group(body, 0.487 * s, 1.098, 0.105)
    ball(shoulder, 0x342c51, 0, -0.157, 0, 0.342, 0.568, 0.332)
    ring(shoulder, s === 1 ? mint : violet, 0, -0.324, 0, 0.127, 0.044)
    ball(shoulder, snow, 0, -0.458, 0.026, 0.333, 0.334, 0.343)
    ball(shoulder, snow, -s * 0.113, -0.437, 0.13, 0.149, 0.165, 0.147)
    return { shoulder }
  })
  const feet = sides.map((s) => {
    const hip = group(root, 0.228 * s, 0.582, 0)
    const leg = ball(hip, ink, 0, -0.2, 0, 0.296, 0.55, 0.301)
    const foot = group(hip)
    box(foot, ink, 0, -0.094, 0.044, 0.38, 0.122, 0.513, 0.06)
    box(foot, s === 1 ? mint : violet, 0, -0.061, 0.044, 0.387, 0.047, 0.518, 0.023)
    box(foot, snow, 0, 0.026, 0.044, 0.401, 0.207, 0.538, 0.103)
    return { hip, foot, leg }
  })
  const harness = group(body, 0, 0.991, -0.692)
  harness.scale.setScalar(0.91)
  if (look.backpacks !== 'none') box(harness, ink, 0, 0, 0.299, 0.584, 0.411, 0.21)
  const pack = accessory(harness, look.backpacks)
  const rack = group(body, 0, 1.581, -0.89)
  const wear = dress(root, head, look, 'solana')
  const gesture = harvestGesture({ lift: 0.142, hold: 0.26, lower: 0.23, maxHold: 0.26 })
  let lastFlash = -Infinity
  return {
    base,
    root,
    ears: tufts,
    rack,
    feet,
    arms,
    harness,
    stripes,
    collect(t) {
      gesture.collect(t)
      if (t - lastFlash >= 0.5) lastFlash = t
    },
    animate(t, phase, motion, jump, turn) {
      const dt = t - lastFlash
      const joy = gesture.amount(t)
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
      const blink = 1 - 0.94 * Math.max(0, Math.sin(t * 2.35)) ** 360
      for (const [i, s] of sides.entries()) {
        eyes[i].scale.y = blink * (1 - 0.17 * joy)
        tufts[i].rotation.z = -s * ((covered ? 1.04 : 0.346) + 0.051 * pass + 0.038 * idle - 0.214 * joy)
        arms[i].shoulder.rotation.set(
          s * 0.86 * step - 0.291 - 0.058 * idle,
          0,
          s * (0.215 + 0.295 * motion + 0.19 * joy + 3.18 * jump),
          'ZXY',
        )
        const { hip, foot, leg } = feet[i]
        hip.position.y = 0.582 + rise
        const lift = Math.max(0, s * pass)
        const height = hip.position.y - (0.155 + jump + 0.269 * lift)
        const reach = s * (0.056 * (1 - motion) + 0.416 * step)
        const angle = Math.atan2(reach, height)
        hip.rotation.x = -angle
        foot.position.y = -Math.hypot(reach, height)
        leg.position.y = 0.5 * foot.position.y
        leg.scale.y = 0.132 - foot.position.y
        foot.rotation.set(angle - 0.58 * s * step * lift, s * 0.107, 0)
      }
      mouth.scale.setScalar(0.001 + joy)
      wag(t, phase, motion, jump, turn)
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
