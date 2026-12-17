import * as T from 'three'
import { ball, box, cyl, group, lathe, line, part, ring, shade } from './toys.js'
import { accessory, dress } from './accessories.js'

const sides = [-1, 1]
const white = 0xfffcff,
  frost = 0xe4efff,
  blue = 0x096ace,
  aqua = 0x16e9f4,
  navy = 0x112450,
  ink = 0x090d28,
  pink = 0xff5982

function helmet(body) {
  // The collar stays anchored to the suit while the head moves inside the dome.
  const radius = 0.822
  const dome = new T.SphereGeometry(radius, 56, 38, 0, Math.PI * 2, 0, Math.acos(-0.596 / radius))
  part(body, dome, white, 0, 1.87, 0.064).finish = 'visor'
  for (const [y, r, h, c] of [
    [1.207, 0.495, 0.093, navy],
    [1.26, 0.57, 0.103, blue],
    [1.304, 0.568, 0.032, aqua],
    [1.317, 0.538, 0.032, navy],
  ]) {
    cyl(body, c, 0, y, 0.064, r, h, 1, 40).finish = 'gloss'
  }
}

function face(head, hat) {
  const cat = lathe(head, white, 0, 0, 0, [
    [0, -0.55],
    [0.23, -0.529],
    [0.42, -0.467],
    [0.565, -0.38],
    [0.646, -0.274],
    [0.679, -0.154],
    [0.659, -0.024],
    [0.634, 0.105],
    [0.585, 0.226],
    [0.512, 0.327],
    [0.397, 0.417],
    [0.259, 0.476],
    [0.139, 0.5],
    [0, 0.505],
  ])
  cat.scale.z = 0.888
  cat.finish = 'fur'
  const eyes = [],
    ears = []
  for (const s of sides) {
    if (hat === 'none' || hat === 'crown' || hat === 'sprout') {
      const ear = group(head, s * (hat === 'sprout' ? 0.492 : 0.41), hat === 'sprout' ? 0.416 : 0.284, -0.055)
      ears.push(ear)
      const outline = [
        [0, -0.14],
        [0.216, -0.11],
        [0.201, 0.018],
        [0.16, 0.124],
        [0.1, 0.228],
        [0.054, 0.29],
        [0.024, 0.317],
        [0, 0.323],
      ]
      lathe(ear, white, 0, 0, 0, outline).scale.z = 0.7
      const inner = lathe(ear, pink, 0, 0.018, 0.069, outline)
      inner.scale.set(0.706, 0.795, 0.43)
      inner.rotation.x = -0.188
    }
    const eye = group(head, s * 0.25, 0.008, 0.535)
    eye.rotation.y = s * 0.365
    eyes.push(eye)
    ball(eye, ink, 0, 0.008, 0, 0.323, 0.379, 0.096)
    ball(eye, 0xf6fdff, 0, -0.003, 0.018, 0.291, 0.343, 0.088)
    const iris = group(eye, -s * 0.014, -0.014, 0.046)
    ball(iris, ink, 0, 0, 0, 0.247, 0.322, 0.077).finish = 'iris'
    ball(iris, ink, 0, 0.02, 0.031, 0.146, 0.235, 0.05)
    ball(iris, 0xffffff, -0.047, 0.082, 0.062, 0.066)
    ball(iris, 0xc0ffff, 0.054, -0.082, 0.041, 0.029)
    const brow = group(head, s * 0.264, 0.248, 0.42)
    brow.rotation.set(-0.42, s * 0.395, 0, 'YXZ')
    line(
      brow,
      ink,
      [
        [-0.072, 0, 0],
        [0, 0.03, 0.013],
        [0.072, 0, 0],
      ],
      0.018,
    )
    for (let i = 0; i < 2; i++) {
      const tuft = lathe(head, white, s * 0.637, -0.128 - i * 0.092, 0.034, [
        [0, -0.076],
        [0.084, -0.057],
        [0.061, 0.014],
        [0.028, 0.07],
        [0, 0.112],
      ])
      tuft.rotation.z = -s * (1.331 + i * 0.288)
      tuft.scale.z = 1.46
    }
    const cheek = group(head, s * 0.456, -0.143, 0.447)
    cheek.rotation.y = 0.72 * s
    ball(cheek, 0xff93ad, 0, 0, 0, 0.168, 0.063, 0.029)
    for (const i of [0, 1]) {
      const y = -0.119 - i * 0.084
      line(
        head,
        navy,
        [
          [s * 0.481, y, 0.44],
          [s * 0.567, y + 0.009 - i * 0.018, 0.368],
          [s * 0.694, y + 0.036 - i * 0.063, 0.286],
        ],
        0.009,
      )
    }
  }
  // Smile follows the curvature of the cheeks.
  const mouth = group(head, 0, -0.19, 0.603)
  mouth.rotation.x = 0.242
  ball(mouth, 0x420f2a, 0, -0.068, -0.014, 0.238, 0.233, 0.068)
  ball(mouth, pink, 0, -0.112, 0.014, 0.163, 0.111, 0.023)
  for (const s of sides) {
    ball(mouth, white, 0.069 * s, 0.043, 0.001, 0.169, 0.145, 0.065)
    line(
      mouth,
      ink,
      [
        [0, 0.047, 0.044],
        [s * 0.051, 0.002, 0.033],
        [s * 0.111, 0.002, 0.024],
        [s * 0.151, 0.044, 0.005],
      ],
      0.012,
    )
  }
  const nose = lathe(mouth, pink, 0, 0.079, 0.045, [
    [0, -0.04],
    [0.022, -0.032],
    [0.062, 0.006],
    [0.057, 0.027],
    [0.032, 0.034],
    [0, 0.036],
  ])
  nose.scale.z = 0.674
  return (t, phase, motion, jump) => {
    const blink = 1 - 0.97 * Math.max(0, Math.cos(t * 2.08 + 1.4)) ** 210
    for (const eye of eyes) eye.scale.y = blink
    ears.forEach((ear, i) => {
      ear.rotation.z =
        -sides[i] * (0.319 + 0.037 * Math.sin(t * 3 + i) + 0.056 * motion * Math.sin(phase * 2) + jump * 0.25)
    })
  }
}

function suit(body, look) {
  ball(body, frost, 0, 0.853, 0, 0.905, 0.985, 0.8)
  const belt = group(body, 0, 0.751, 0)
  belt.scale.z = 0.91
  cyl(belt, navy, 0, 0, 0, 0.451, 0.113)
  cyl(belt, blue, 0, 0, 0, 0.458, 0.073)
  if (look.hats === 'none') helmet(body)
  else {
    cyl(body, navy, 0, 1.235, 0.038, 0.412, 0.153)
    ring(body, blue, 0, 1.269, 0.038, 0.398, 0.051)
  }
  ball(body, frost, 0, 1.353, 0.046, 0.712, 0.337, 0.65)
  const panel = group(body, 0, 0.934, 0.386)
  box(panel, navy, 0, 0, 0, 0.467, 0.368, 0.145, 0.047)
  box(panel, white, 0, 0, 0.024, 0.432, 0.33, 0.15, 0.043)
  box(panel, navy, 0, 0.045, 0.104, 0.323, 0.139, 0.034, 0.016)
  box(panel, aqua, 0, 0.045, 0.126, 0.267, 0.094, 0.018, 0.008)
  for (const i of [0, 1])
    box(panel, white, 0.043 + i * 0.054, 0.045, 0.138, 0.022, 0.09, 0.009).rotation.z = -0.49
  for (const i of [-1, 0, 1]) ball(panel, [pink, blue, blue][i + 1], i * 0.105, -0.084, 0.109, 0.057)
  const badge = group(body, 0.285, 1.099, 0.309)
  badge.rotation.set(-0.19, 0.72, 0, 'YXZ')
  ball(badge, navy, 0, 0, 0, 0.199, 0.199, 0.046)
  for (let i = -2; i <= 2; i++) {
    const r = Math.sqrt(0.077 ** 2 - (i * 0.031) ** 2)
    line(
      badge,
      i > 0 ? 0x88fdb1 : aqua,
      [
        [-r, i * 0.031 + 0.015, 0.026],
        [0, i * 0.031 + 0.01, 0.029],
        [r, i * 0.031 - 0.024, 0.026],
      ],
      0.009,
    )
  }
}

function arm(body, s) {
  const shoulder = group(body, s * 0.394, 1.085, 0.024)
  ball(shoulder, white, 0, -0.122, 0, 0.317, 0.506, 0.319)
  const elbow = group(shoulder, 0, -0.293, 0)
  ball(elbow, white, 0, -0.092, 0, 0.294, 0.396, 0.292)
  ring(elbow, 0xc3d8f8, 0, -0.044, 0, 0.136, 0.015)
  cyl(elbow, blue, 0, -0.22, 0, 0.152, 0.093)
  ring(elbow, aqua, 0, -0.247, 0, 0.146, 0.012)
  const paw = group(elbow, 0, -0.366, 0)
  ball(paw, white, 0, 0, 0, 0.281, 0.305, 0.278)
  ball(paw, white, -0.11 * s, 0.01, 0.063, 0.109, 0.154, 0.147)
  for (let i = -1; i <= 1; i++) ball(paw, white, i * 0.073, -0.079, 0.032, 0.123, 0.14, 0.192)
  return { shoulder, elbow }
}

function leg(root, s) {
  const hip = group(root, s * 0.204, 0.66, 0)
  const shin = group(hip)
  ball(shin, white, 0, -0.366, 0, 0.405, 0.913, 0.42)
  ball(shin, frost, 0, -0.694, 0, 0.341, 0.605, 0.334)
  cyl(shin, blue, 0, -0.588, 0, 0.177, 0.123)
  ring(shin, aqua, 0, -0.555, 0, 0.173, 0.012)
  const foot = group(hip)
  ball(foot, navy, 0, -0.067, 0.095, 0.34, 0.12, 0.527)
  ball(foot, white, 0, -0.006, 0.095, 0.35, 0.197, 0.54)
  cyl(foot, blue, 0, 0.061, 0, 0.161, 0.071)
  return { hip, shin, foot }
}

// Sweep a tapered tube along a chain of fixed-length links. Each ring follows
// the previous frame of the curve, so even a vertical curl has no twist seam.
function plume(body) {
  const links = 32,
    sides = 14,
    length = 1.74
  const mesh = new T.CylinderGeometry(1, 1, 1, sides, links, true)
  const { position, normal } = mesh.attributes
  position.setUsage(T.DynamicDrawUsage)
  normal.setUsage(T.DynamicDrawUsage)
  const tail = part(body, mesh, white, 0, 0.547, -0.29)
  tail.finish = 'fur'
  const center = new T.Vector3(),
    tangent = new T.Vector3()
  const across = new T.Vector3(),
    perpendicular = new T.Vector3(),
    radial = new T.Vector3()
  const circle = Array.from({ length: sides + 1 }, (_, i) => {
    const a = (2 * Math.PI * i) / sides
    return [Math.sin(a), Math.cos(a)]
  })
  const smooth = T.MathUtils.smoothstep
  const radius = (u) => (0.085 + 0.062 * Math.sin(2.94 * u)) * (1 - smooth(u, 0.76, 1))
  const rings = Array.from({ length: links + 1 }, (_, j) => {
    const u = j / links
    return {
      u,
      index: j * (sides + 1),
      width: radius(u),
      slope: (radius(u + 0.001) - radius(u - 0.001)) / (0.002 * length),
      yaw: 0,
      pitch: 0,
    }
  })
  let last
  return (t, phase, motion, jump, turn) => {
    const dt = t - last
    last = t
    center.set(0, 0, 0)
    across.set(1, 0, 0)
    for (const ring of rings) {
      const { u, width, slope } = ring
      // The base dips below the backpack. At rest the tip curls up and
      // flicks, then streams out behind the cat as it picks up speed.
      const wave = 1.69 * t + 0.29 * Math.sin(t * 0.91) - 0.89 * u
      const idle = 1.27 * Math.tanh(1.7 * Math.cos(wave)) + 0.24 * u * Math.sin(3.9 * t - 4 * u)
      const stride = 0.46 * Math.sin(phase - 2.65 * u) + 0.2 * Math.sin(3.7 * t - 1.6 * u)
      // Keep the first links between the boots during a sprint.
      const sweep = T.MathUtils.lerp(0.42, 0.08, motion)
      const yaw =
        (T.MathUtils.lerp(idle, stride, motion) - 0.8 * turn) *
        T.MathUtils.lerp(sweep, 1, smooth(u, 0.02 + 0.12 * motion, 0.37))
      const lift =
        (1.35 + 0.48 * Math.cos(2.67 * t - 2.8 * u)) * (1 - motion) +
        (0.46 + 0.28 * Math.cos(phase - 3 * u)) * motion
      const flick = 1.04 * Math.sin(3.45 * t - 4.1 * u) + 0.22 * Math.sin(5.3 * t - 2 * u)
      const pitch =
        (-0.59 + 0.06 * motion) * (1 - smooth(u, 0.05, 0.38)) +
        (lift + 0.95 * jump) * smooth(u, 0.54, 0.81) +
        flick * (1 - 0.46 * motion) * smooth(u, 0.67, 1)
      // Let the end catch up on turns and stops, independent of frame rate.
      const follow = dt >= 0 && dt < 0.5 ? 1 - Math.exp(-dt / (0.022 + 0.104 * u * u)) : 1
      ring.yaw += (yaw - ring.yaw) * follow
      // Allow a tighter hook only once the tail is beside the pack.
      const limit = 1.76 + 0.56 * smooth(Math.abs(center.x), 0.82, 1.08)
      ring.pitch += (Math.min(limit, pitch) - ring.pitch) * follow
      const horizontal = Math.cos(ring.pitch)
      tangent.set(-Math.sin(ring.yaw) * horizontal, Math.sin(ring.pitch), -Math.cos(ring.yaw) * horizontal)
      if (u > 0) center.addScaledVector(tangent, length / links)
      perpendicular.crossVectors(tangent, across).normalize()
      across.crossVectors(perpendicular, tangent)
      let index = ring.index
      for (const [sin, cos] of circle) {
        radial.copy(across).multiplyScalar(sin).addScaledVector(perpendicular, cos)
        position.setXYZ(
          index,
          center.x + width * radial.x,
          center.y + width * radial.y,
          center.z + width * radial.z,
        )
        radial.addScaledVector(tangent, -slope).normalize()
        normal.setXYZ(index++, radial.x, radial.y, radial.z)
      }
    }
    position.needsUpdate = normal.needsUpdate = true
  }
}

export function jupiter(parent, look = { hats: 'none', backpacks: 'orbit' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.1, 1.48, 0.016, 0.59)
  const head = group(body, 0, 1.816, 0.072)
  const expression = face(head, look.hats)
  suit(body, look)
  const wag = plume(body)
  const rack = group(body, 0, 1.53, -0.966)
  // Leave room for the sweep under the longer bag and jet nozzles.
  const packHeight = look.backpacks === 'exchange' || look.backpacks === 'jet' ? 1.06 : 0.943
  const harness = group(body, 0, packHeight, -0.685)
  harness.scale.set(0.914, 0.92, 1)
  if (look.backpacks !== 'none') box(harness, navy, 0, 0, 0.297, 0.698, 0.42, 0.222, 0.067)
  const animatePack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'jupiter')
  const arms = sides.map((s) => arm(body, s))
  const feet = sides.map((s) => leg(root, s))
  return {
    base,
    root,
    rack,
    feet,
    harness,
    arms,
    animate(t, phase, motion, jump, turn) {
      const step = Math.sin(phase),
        pass = Math.cos(phase),
        breath = Math.sin(t * 3)
      const bounce = 0.081 * motion * pass ** 2
      const rise = jump + bounce + 0.012 * breath
      const roll = 0.021 * Math.sin(t * 2.2) + 0.052 * motion * pass - 0.107 * turn
      const pitch = 0.079 * motion + 0.009 * breath
      body.rotation.set(pitch, -motion * 0.069 * step, roll, 'YXZ')
      body.position.set(0.66 * roll, rise, -pitch * 0.66)
      head.rotation.set(
        -0.455 - 0.046 * motion + 0.019 * breath,
        0.092 * Math.sin(t * 1.41) + 0.176 * turn,
        0.018 - 0.48 * roll,
        'YXZ',
      )
      wag(t, phase, motion, jump, turn)
      expression(t, phase, motion, jump)
      wear(t, phase, motion)
      animatePack?.(t)
      for (const [i, s] of sides.entries()) {
        const { shoulder, elbow } = arms[i]
        shoulder.rotation.set(
          0.49 * step * s * motion,
          0,
          s * (0.42 + 0.052 * breath + 0.17 * motion + 2.86 * jump),
          'ZXY',
        )
        elbow.rotation.x = -1.118 + 0.127 * motion * step * s
        elbow.rotation.z = -s * 0.21
        const { hip, shin, foot } = feet[i]
        const lift = Math.max(0, s * pass) * motion
        const length = 0.66 + rise - (0.127 + jump + 0.266 * lift)
        const reach = s * (0.084 + motion * (0.454 * step - 0.084))
        const stride = Math.atan2(reach, length)
        hip.position.y = 0.66 + rise
        hip.rotation.x = -stride
        shin.scale.y = Math.hypot(reach, length)
        foot.position.y = -shin.scale.y
        foot.rotation.set(stride - 0.58 * lift * step * s, s * 0.119, 0)
      }
    },
  }
}
