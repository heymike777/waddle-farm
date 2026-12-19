import { MathUtils } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, group, lathe, part, shade } from './toys.js'
import { tailTube } from './tail.js'

const sides = [-1, 1]
const mint = 0x32cfac
const jade = 0x087e78
const mango = 0xff9337
const vanilla = 0xffefbb
const ink = 0x24172a

function clay(...args) {
  const piece = ball(...args)
  piece.finish = 'clay'
  return piece
}

function horn(head, x, y, z, size, angle) {
  const tip = lathe(head, vanilla, x, y, z, [
    [0, -0.07],
    [0.102, -0.044],
    [0.118, 0],
    [0.108, 0.075],
    [0.057, 0.231],
    [0.036, 0.265],
    [0, 0.278],
  ])
  tip.scale.setScalar(size)
  tip.rotation.set(angle, 0, -x * 0.82)
}

function face(head, bare) {
  const frill = group(head, 0, 0.012, -0.162)
  // The outer lobes wrap forward around the cheeks. Leave room for hat brims.
  for (let i = -4; i <= 4; i++) {
    if (!bare && Math.abs(i) < 3) continue
    const lobe = group(frill, 0, 0, Math.abs(i) * 0.036)
    lobe.rotation.z = i * 0.445
    const r = 0.69 - 0.014 * Math.abs(i)
    clay(lobe, mango, 0, r, 0, 0.483, 0.557, 0.24)
    clay(lobe, jade, 0, r - 0.057, 0.039, 0.445, 0.533, 0.216)
    clay(lobe, 0xffcd48, 0, r + 0.071, 0.131, 0.145, 0.113, 0.062)
  }
  clay(head, mint, 0, -0.02, 0.101, 1.327, 1.133, 1.056)
  const eyes = sides.map((s) => {
    if (bare) horn(head, s * 0.335, 0.335, 0.403, 1.28, 0.58)
    const eye = group(head, s * 0.292, 0.068, 0.568)
    eye.rotation.y = 0.372 * s
    ball(eye, ink, 0, 0, 0, 0.21, 0.264, 0.106).finish = 'gloss'
    ball(eye, 0xffffff, -0.031, 0.048, 0.047, 0.067).finish = 'aether'
    ball(eye, 0xffeeaf, 0.039, -0.05, 0.046, 0.028).finish = 'aether'
    clay(head, 0xff876e, s * 0.449, -0.102, 0.486, 0.175, 0.095, 0.055).rotation.y = s * 0.652
    clay(head, jade, s * 0.164, 0.271, 0.537, 0.063, 0.073, 0.043)
    return eye
  })
  clay(head, 0x84e7bf, 0, -0.19, 0.573, 0.873, 0.429, 0.577)
  horn(head, 0, -0.005, 0.73, 0.71, 0.89)
  for (const s of sides) {
    clay(head, jade, s * 0.166, -0.153, 0.836, 0.066, 0.084, 0.032).rotation.z = 0.46 * s
  }
  const jaw = group(head, 0, -0.394, 0.582)
  clay(jaw, vanilla, 0, 0, 0, 0.662, 0.238, 0.453)
  const mouth = group(head, 0, -0.324, 0.754)
  ball(mouth, 0x521937, 0, -0.062, 0, 0.411, 0.231, 0.105)
  ball(mouth, 0xff6574, 0, -0.119, 0.034, 0.259, 0.1, 0.062)
  return { frill, eyes, jaw, mouth }
}

function tail(body) {
  const { mesh, wag } = tailTube(
    1.218,
    (u) => 0.214 * (1 - u) ** 2 + 0.083 * Math.sqrt(1 - MathUtils.clamp((u - 0.922) / 0.078, 0, 1) ** 2),
    0.12,
    (link, center, follow, t, phase, motion, jump, turn) => {
      const bend = MathUtils.smoothstep(link.u, 0.08, 0.9)
      const yaw =
        (1 - motion) * (1.24 + 0.51 * Math.sin(3 * t - link.u)) +
        motion * (0.62 * Math.sin(phase - 2 * link.u) - 0.58 * turn)
      const pitch = -0.36 + bend * (1.17 + jump - motion * 0.52 + 0.17 * Math.sin(4 * t))
      link.yaw += (yaw * bend - link.yaw) * follow
      link.pitch += (pitch - link.pitch) * follow
    },
  )
  part(body, mesh, mint, 0, 0.58, -0.24)
  return wag
}

export function claynosaurz(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.24, 1.44, 0.014, 0.53)
  ball(body, mint, 0, 0.835, 0, 1.105, 1.196, 1.016).finish = 'clayBelly'
  const head = group(body, 0, 1.788, 0.067)
  const { frill, eyes, jaw, mouth } = face(head, !look.hats || look.hats === 'none')
  const wag = tail(body)
  const chips = [mango, 0xff6580, 0xffcc37, mint, 0xff6580, mango, 0xffcc37].map((c, i) => {
    const pivot = group(body, 0, 1.78, 0.26)
    pivot.rotation.z = (i - 3) * 0.46
    const chip = group(pivot)
    clay(chip, c, 0, 0, 0, 0.105, 0.164, 0.092)
    return chip
  })
  const arms = sides.map((s) => {
    const shoulder = group(body, s * 0.472, 1.071, 0.068)
    clay(shoulder, mint, 0, -0.215, 0, 0.334, 0.684, 0.351)
    clay(shoulder, jade, s * 0.123, -0.165, 0.103, 0.068, 0.093, 0.067)
    for (const j of [-1, 0, 1]) clay(shoulder, vanilla, j * 0.078, -0.474, 0.085, 0.08, 0.117, 0.084)
    return { shoulder }
  })
  const feet = sides.map((s) => {
    const hip = group(root, s * 0.222, 0.563, 0)
    const leg = clay(hip, mint, 0, -0.2, 0, 0.367, 0.577, 0.344)
    const foot = group(hip)
    clay(foot, mint, 0, 0, 0.042, 0.401, 0.284, 0.481)
    for (const j of [-1, 0, 1])
      clay(foot, vanilla, j * 0.108, -0.049, 0.251 - 0.037 * j * j, 0.11, 0.136, 0.169)
    return { hip, foot, leg }
  })
  const harness = group(body, 0, 1.055, -0.703)
  harness.scale.setScalar(0.9)
  const rack = group(body, 0, 1.558, -0.933)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'claynosaurz')
  const gesture = harvestGesture()
  return {
    base,
    root,
    arms,
    feet,
    harness,
    rack,
    frill,
    jaw,
    collect: gesture.collect,
    animate(t, phase, motion, jump, turn) {
      const dt = gesture.effectTime(t)
      const roar = gesture.amount(t)
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const rise = jump + 0.084 * pass ** 2 + 0.018 * Math.sin(t * 3)
      const roll = 0.068 * pass - 0.114 * turn + 0.024 * Math.sin(t * 1.76)
      const lean = 0.127 * motion
      body.position.set(0.65 * roll, rise, -0.65 * lean)
      body.rotation.set(lean, -0.109 * step, roll, 'YXZ')
      head.rotation.set(
        -0.334 - 0.104 * motion - 0.139 * roar,
        0.092 * Math.sin(1.54 * t) + 0.183 * turn,
        -0.37 * roll + 0.094 * roar,
        'YXZ',
      )
      const blink = 1 - 0.926 * Math.max(0, Math.cos(t * 2.186 + 1.67)) ** 362
      for (const eye of eyes) eye.scale.y = blink
      jaw.position.y = -0.394 - 0.104 * roar
      mouth.scale.y = 0.27 + 0.73 * roar
      frill.scale.set(1 + 0.144 * roar, 1 + 0.115 * roar, 1)
      frill.rotation.x = 0.044 * Math.sin(3 * t) + 0.066 * pass
      for (const [i, chip] of chips.entries()) {
        const u = MathUtils.clamp((dt - 0.04 * (i % 3)) / 0.513, 0, 1)
        chip.position.y = 0.921 + u * (0.79 + 0.27 * (i % 2))
        chip.rotation.set(u * 4, i, u * 6 + i)
        chip.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * u)))
      }
      for (const [i, s] of sides.entries()) {
        arms[i].shoulder.rotation.set(
          s * 0.749 * step - 0.412 - 0.049 * Math.sin(3 * t),
          0,
          s * (0.216 + 0.257 * motion + 2.86 * jump + 0.655 * roar),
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
