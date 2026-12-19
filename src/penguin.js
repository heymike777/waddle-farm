import { accessory, dress } from './accessories.js'
import { MathUtils, SphereGeometry } from 'three'
import { harvestGesture } from './harvest-gesture.js'
import { ball, box, geometry, group, lathe, line, part, ring, shade } from './toys.js'

const sides = [-1, 1]
const orange = 0xff971c

function face(head, coat, pink, hat) {
  const round = geometry('penguinHead', () => new SphereGeometry(0.5, 48, 32))
  part(head, round, coat, 0, 0, 0, 1.25, 1.22, 1.19).finish = 'penguinFace'
  if (!hat || hat === 'none') {
    const feather = geometry('penguinTuft', () => new SphereGeometry(0.5, 16, 12))
    // The three feathers sweep forward along the crown.
    for (let i = 0; i < 3; i++) {
      const tuft = part(
        head,
        feather,
        coat,
        0,
        0.653 - i * 0.041,
        0.045 + i * 0.116,
        0.104,
        0.186 - i * 0.019,
        0.18,
      )
      tuft.rotation.x = 0.59
    }
  }

  const eyes = sides.map((s) => {
    const eye = group(head, 0.275 * s, -0.024, 0.533)
    eye.rotation.y = 0.435 * s
    if (pink) {
      // Taper the top of the eye and leave the lower edge nearly flat.
      lathe(eye, 0x160f20, 0, 0, 0, [
        [0, -0.111],
        [0.049, -0.108],
        [0.073, -0.094],
        [0.081, -0.064],
        [0.078, -0.024],
        [0.063, 0.036],
        [0.04, 0.085],
        [0.021, 0.106],
        [0, 0.111],
      ]).scale.z = 0.428
      ball(eye, 0xffffff, -0.013, 0.033, 0.027, 0.046, 0.071, 0.019).finish = 'aether'
      const cheek = ball(head, 0xff6997, s * 0.293, -0.209, 0.489, 0.163, 0.092, 0.032)
      cheek.rotation.set(0.351, 0.509 * s, 0, 'YXZ')
    } else {
      ball(eye, 0x130f20, 0, 0, 0, 0.188, 0.228, 0.076)
      ball(eye, 0xffffff, 0.017, 0.035, 0.033, 0.081, 0.108, 0.023).finish = 'aether'
      ball(eye, 0xffffff, -0.039, -0.058, 0.03, 0.032, 0.038, 0.015).finish = 'aether'
    }
    return eye
  })

  const beak = group(head, 0, -0.165, 0.579)
  ball(beak, 0xff8212, 0, -0.027, 0.003, 0.231, 0.122, 0.185)
  ball(beak, orange, 0, 0.019, 0, 0.254, 0.145, 0.211)
  line(
    beak,
    0x812d16,
    [
      [-0.093, 0, 0.068],
      [-0.063, -0.01, 0.085],
      [0, -0.014, 0.095],
      [0.063, -0.01, 0.085],
      [0.093, 0, 0.068],
    ],
    0.008,
  )
  return eyes
}

function winterScarf(body) {
  const gold = 0xffc21a
  const wrap = group(body, 0, 1.243, 0)
  wrap.rotation.z = -0.056
  ring(wrap, 0xff9609, 0, -0.038, 0, 0.477, 0.104).scale.y *= 0.933
  ring(wrap, gold, 0, 0.039, 0, 0.491, 0.104).scale.y *= 0.939
  const knot = group(wrap, -0.252, -0.053, 0.447)
  knot.rotation.y = -0.419
  ball(knot, gold, 0, 0, 0, 0.311, 0.231, 0.247)
  const end = group(knot)
  box(end, gold, 0, -0.285, 0, 0.222, 0.546, 0.119, 0.05)
  for (const y of [-0.39, -0.474]) box(end, 0xfff9df, 0, y, 0, 0.225, 0.044, 0.125, 0.019)
  for (const x of [-0.078, -0.026, 0.026, 0.078]) {
    ball(end, 0xffa512, x, -0.565, 0, 0.051, 0.115, 0.084)
  }
  return end
}

function winterGreeting(body, head, eyes) {
  const scarf = winterScarf(body)
  const wink = group(head, 0.275, -0.024, 0.544)
  wink.rotation.y = 0.435
  line(
    wink,
    0x130f20,
    [
      [-0.09, -0.01, 0],
      [0, 0.038, 0.01],
      [0.09, -0.01, 0],
    ],
    0.019,
  )
  for (const s of sides) {
    const blush = ball(head, 0xff8996, s * 0.315, -0.173, 0.486, 0.159, 0.069, 0.03)
    blush.rotation.set(0.31, s * 0.54, 0, 'YXZ')
  }
  const snowflake = group(body)
  for (let i = 0; i < 6; i++) {
    const branch = group(snowflake)
    branch.rotation.z = (Math.PI * i) / 3
    box(branch, 0x24baff, 0, 0.127, 0, 0.054, 0.265, 0.058)
    for (const s of sides)
      box(branch, 0x5ddfff, s * 0.038, 0.163, 0, 0.043, 0.136, 0.046).rotation.z = -s * 0.79
    ball(branch, 0xe7fcff, 0, 0.25, 0, 0.065)
  }
  ball(snowflake, 0xf3ffff, 0, 0, 0, 0.148)
  const gesture = harvestGesture({ lift: 0.24 })
  return {
    snowflake,
    collect: gesture.collect,
    animate(t, step, motion, wing) {
      const lift = gesture.amount(t)
      scarf.rotation.set(-0.297 - 0.091 * motion - 0.08 * step, 0, -0.192 + 0.074 * step)
      const close = MathUtils.smoothstep(lift, 0.44, 0.93)
      eyes[1].scale.multiplyScalar(Math.max(0.001, 1 - close))
      wink.scale.setScalar(Math.max(0.001, close))
      snowflake.position.set(1.134, 1.996 + 0.281 * (1 - lift) + 0.04 * Math.sin(t * 7), 0.362)
      snowflake.rotation.set(-0.38, 0, t * 1.8)
      snowflake.scale.setScalar(Math.max(0.001, lift))
      head.rotation.y += 0.265 * lift
      head.rotation.z -= 0.131 * lift
      wing.rotation.x = MathUtils.lerp(wing.rotation.x, -0.33, lift)
      wing.rotation.z = MathUtils.lerp(wing.rotation.z, 1.91, lift)
    },
  }
}

export function penguin(parent, id, look = { hats: 'none', backpacks: 'crate' }) {
  const pink = id === 'pudgy-pink'
  const pengu = id === 'pengu'
  const coat = pengu ? 0x203356 : pink ? 0xff95bd : 0x639cff
  const base = group(parent)
  const root = group(base)
  const body = group(root)
  shade(base, 0, 0, 2.04, 1.38, 0.015, 0.59)
  const belly = lathe(body, coat, 0, 0.79, 0, [
    [0, -0.68],
    [0.17, -0.665],
    [0.318, -0.622],
    [0.447, -0.556],
    [0.545, -0.468],
    [0.605, -0.366],
    [0.639, -0.248],
    [0.65, -0.121],
    [0.644, 0],
    [0.621, 0.131],
    [0.577, 0.274],
    [0.516, 0.408],
    [0.437, 0.531],
    [0.342, 0.618],
    [0.205, 0.677],
    [0, 0.705],
  ])
  belly.scale.z = 0.914
  belly.finish = 'penguinBelly'
  const head = group(body, 0, 1.715, 0.026)
  const eyes = face(head, coat, pink, look.hats)
  const greeting = pengu ? winterGreeting(body, head, eyes) : null
  const wear = dress(root, head, look, 'penguin')
  const harness = group(body, 0, 1.012, -0.715)
  harness.scale.set(0.89, 0.94, 0.94)
  if (look.backpacks !== 'none') box(harness, 0x633620, 0, 0, 0.266, 0.592, 0.461, 0.26, 0.067)
  const packMotion = accessory(harness, look.backpacks)
  const rack = group(body, 0, 1.609, -0.887)

  const arms = sides.map((s) => {
    const shoulder = group(body, s * 0.477, 1.256, 0.009)
    const wing = lathe(shoulder, coat, 0, -0.428, 0, [
      [0, -0.5],
      [0.174, -0.478],
      [0.314, -0.407],
      [0.419, -0.28],
      [0.48, -0.132],
      [0.5, 0.03],
      [0.483, 0.188],
      [0.424, 0.325],
      [0.336, 0.425],
      [0.23, 0.477],
      [0, 0.5],
    ])
    wing.scale.set(0.252, 1.02, 0.408)
    return { shoulder }
  })
  const feet = sides.map((s) => {
    const foot = group(root)
    ball(foot, orange, 0, 0, 0.052, 0.431, 0.226, 0.609)
    ball(foot, orange, 0, 0.072, -0.028, 0.287, 0.231, 0.307)
    return { foot }
  })
  return {
    base,
    root,
    arms,
    feet,
    harness,
    rack,
    snowflake: greeting?.snowflake,
    collect: greeting?.collect,
    animate(t, phase, motion, jump, turn) {
      const pass = Math.cos(phase) * motion
      const step = Math.sin(phase) * motion
      const breath = Math.sin(t * 2.7)
      const roll = 0.021 * Math.sin(t * 1.8) + 0.115 * pass - 0.092 * turn
      const pitch = 0.08 * motion
      const rise = jump + 0.066 * pass * pass + 0.011 * breath
      // Waddle about the hips while keeping the supporting foot flat.
      body.position.set(0.65 * roll - 0.064 * pass, rise, -0.65 * pitch)
      body.rotation.set(pitch, -0.119 * step, roll, 'YXZ')
      head.rotation.set(
        -0.355 - pitch + 0.026 * breath,
        0.084 * Math.sin(t * 1.51) + 0.193 * turn,
        -0.53 * roll + 0.032 * Math.sin(t * 1.91),
        'YXZ',
      )
      const blink = 1 - 0.94 * Math.max(0, Math.cos(2.05 * t + 2.25)) ** 430
      for (const eye of eyes) eye.scale.set(1, blink, 1)
      for (const [i, s] of sides.entries()) {
        const lift = Math.max(0, s * pass)
        const foot = feet[i].foot
        foot.position.set(s * (0.243 + 0.046 * lift), 0.115 + 0.254 * lift + jump, 0.07 + s * 0.301 * step)
        foot.rotation.set(-0.64 * lift * s * step, s * (0.23 + 0.186 * lift), 0)
        const flap = 0.475 + 0.045 * breath + motion * 0.203 + 0.09 * lift + 3.17 * jump
        arms[i].shoulder.rotation.set(0.48 * s * step - 0.061, 0, s * flap, 'ZXY')
      }
      greeting?.animate(t, step, motion, arms[1].shoulder)
      wear(t, phase, motion)
      packMotion?.(t)
    },
  }
}
