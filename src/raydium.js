import { MathUtils, SphereGeometry, TorusGeometry } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, box, cyl, geometry, group, line, part, shade } from './toys.js'

const sides = [-1, 1]
const indigo = 0x3522a6
const ink = 0x151146
const cyan = 0x39fff8
const lilac = 0xcb8aff

// Bend the fins up near the tips and pull their trailing edges in towards the body.
function wing(s) {
  const mesh = new SphereGeometry(0.5, 32, 24)
  const { position: v, normal: n } = mesh.attributes
  for (let i = 0; i < v.count; i++) {
    const t = v.getY(i) + 0.5
    const width = 1.48 - 1.22 * t
    const x = v.getX(i),
      z = v.getZ(i)
    v.setXYZ(i, x * width - s * 1.31 * t ** 3, t, z * width - 0.32 * t ** 2)
    // Keep the normals continuous across the duplicated meridian.
    const dx = 1.22 * x + s * 3.93 * t ** 2
    const dz = 1.22 * z + 0.64 * t
    n.setY(i, n.getY(i) * width + dx * n.getX(i) + dz * n.getZ(i))
  }
  mesh.normalizeNormals()
  return mesh
}

function hex(parent, color, size, thickness) {
  const shape = geometry('rayHex' + thickness, () => new TorusGeometry(1, thickness, 8, 6))
  const frame = part(parent, shape, color, 0, 0, 0, size, size, size)
  frame.rotation.z = Math.PI / 6
  frame.finish = 'aether'
  return frame
}

function badge(body) {
  const pin = group(body, 0, 0.926, 0.522)
  pin.rotation.x = 0.057
  cyl(pin, ink, 0, 0, 0, 0.237, 0.104, 1, 6).rotation.x = Math.PI / 2
  hex(pin, cyan, 0.22, 0.083).position.z = 0.052
  const letter = line(
    pin,
    0xffffff,
    [
      [-0.071, -0.096, 0.06],
      [-0.071, 0.09, 0.06],
      [0.036, 0.09, 0.06],
      [0.08, 0.04, 0.06],
      [0.04, -0.01, 0.06],
      [-0.022, -0.01, 0.06],
    ],
    0.021,
  )
  letter.finish = 'aether'
  const leg = box(pin, 0xffffff, 0.05, -0.05, 0.061, 0.043, 0.14, 0.039, 0.018)
  leg.rotation.z = 0.73
  leg.finish = 'aether'
  return pin
}

function face(head, bare) {
  const shape = geometry('rayHead', () => new SphereGeometry(0.5, 48, 32))
  part(head, shape, indigo, 0, 0, 0, 1.67, 1.232, 1.34).finish = 'rayFace'
  const eyes = sides.map((s) => {
    if (bare) {
      const horn = group(head, 0.432 * s, 0.352, 0.028)
      horn.rotation.z = -s * 0.49
      const lobe = part(
        horn,
        geometry('rayWing' + s, () => wing(s)),
        indigo,
        0,
        0,
        0,
        0.202,
        0.555,
        0.29,
      )
      lobe.finish = 'rayTip'
    }
    const socket = group(head, s * 0.29, -0.033, 0.627)
    socket.rotation.y = 0.292 * s
    const eye = group(socket)
    ball(eye, ink, 0, 0, 0, 0.239, 0.311, 0.117).finish = 'iris'
    ball(eye, 0xffffff, -0.031, 0.053, 0.051, 0.087).finish = 'aether'
    ball(eye, 0xb5ffff, 0.043, -0.042, 0.053, 0.038).finish = 'aether'
    const flash = group(socket, 0, 0, 0.073)
    for (const angle of [0, Math.PI / 2]) {
      const ray = ball(flash, cyan, 0, 0, 0, 0.051, 0.209, 0.042)
      ray.rotation.z = angle
      ray.finish = 'aether'
    }
    ball(head, 0xff85bc, s * 0.433, -0.18, 0.548, 0.17, 0.072, 0.041).rotation.set(0.32, 0.49 * s, 0, 'YXZ')
    return { eye, flash }
  })
  line(
    head,
    ink,
    [
      [-0.095, -0.12, 0.655],
      [0, -0.176, 0.646],
      [0.095, -0.12, 0.655],
    ],
    0.018,
  )
  for (const s of sides) ball(head, ink, s * 0.095, -0.12, 0.655, 0.036)
  return (t, pulse) => {
    const blink = 1 - 0.94 * Math.max(0, Math.cos(t * 2.15 + 1.59)) ** 390
    for (const { eye, flash } of eyes) {
      eye.scale.y = blink + (1 - blink) * pulse
      flash.scale.setScalar(Math.max(0.001, pulse))
      flash.rotation.z = 0.44 * (1 - pulse)
    }
  }
}

function tailFin(body) {
  const tail = group(body, 0, 0.614, -0.206)
  line(
    tail,
    indigo,
    [
      [0, 0, 0],
      [0, -0.202, -0.38],
      [0, -0.24, -0.79],
      [0, -0.127, -1.074],
    ],
    0.052,
  )
  ball(tail, indigo, 0, -0.105, -0.165, 0.259, 0.219, 0.549).rotation.x = -0.53
  const tip = group(tail, 0, -0.107, -1.098)
  tip.rotation.x = 0.59
  ball(tip, 0x6452fa, 0, 0, 0, 0.199, 0.194, 0.305)
  ball(tip, cyan, 0, 0, -0.047, 0.164, 0.162, 0.284).finish = 'aether'
  return tail
}

function burst(body) {
  return Array.from({ length: 6 }, (_, i) => {
    const spark = group(body)
    const size = [0.131, 0.084, 0.11][Math.floor(i / 2)]
    hex(spark, i === 2 || i === 3 ? lilac : cyan, size, 0.18)
    ball(spark, 0xffffff, 0, 0, 0, size * 0.53).finish = 'aether'
    return spark
  })
}

export function raydium(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  const shadow = shade(base, 0, 0, 2.38, 1.59, 0.013, 0.49)
  const belly = ball(body, indigo, 0, 0.981, 0, 1.083, 1.146, 1.05)
  belly.rotation.x = 0.213
  belly.finish = 'rayBib'
  const tail = tailFin(body)
  const head = group(body, 0, 1.653, 0.098)
  const pose = face(head, !look.hats || look.hats === 'none')
  const pin = badge(body)
  const arms = sides.map((s) => {
    const shoulder = group(body, s * 0.396, 1.14, 0.09)
    const fin = part(
      shoulder,
      geometry('rayWing' + s, () => wing(s)),
      indigo,
      0,
      -0.16,
      0,
      0.254,
      1.138,
      0.872,
    )
    fin.finish = 'rayWing'
    return { shoulder }
  })
  const harness = group(body, 0, 1.151, -0.729)
  harness.scale.setScalar(0.905)
  const rack = group(body, 0, 1.71, -1.006)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'raydium')
  const sparks = burst(body)
  const gesture = harvestGesture({ hold: 0.4 })
  return {
    base,
    root,
    arms,
    harness,
    rack,
    tail,
    sparks,
    collect: gesture.collect,
    animate(t, phase, motion, jump, turn) {
      const dt = gesture.effectTime(t)
      const pulse = gesture.amount(t)
      const wave = Math.sin(t * 3.86)
      const beat = wave * (1 - motion) + Math.sin(phase * 0.5) * motion
      const lean = 0.318 * motion - 0.079 * pulse
      const roll = -0.206 * turn + 0.046 * Math.sin(t * 2.34)
      const rise = 0.084 * beat + 0.077 * motion + 0.124 * pulse + jump
      body.position.set(1.25 * roll, rise, -1.25 * lean)
      body.rotation.set(lean, 0.047 * Math.sin(t * 1.95), roll, 'YXZ')
      head.rotation.set(-0.355 - 0.17 * motion + 0.033 * wave, 0.162 * turn, -0.49 * roll, 'YXZ')
      shadow.scale.x = 2.38 - 0.83 * rise
      tail.rotation.set(0.072 * wave - lean, 0.36 * Math.sin(3 * t) + 0.3 * turn, 0)
      pin.scale.setScalar(1 + 0.16 * pulse)
      pose(t, pulse)
      for (const [i, s] of sides.entries()) {
        const sweep = 2.33 - 0.259 * motion + beat * (0.223 + 0.131 * motion)
        arms[i].shoulder.rotation.set(
          0.06 + 0.153 * motion,
          0,
          -s * MathUtils.lerp(sweep, 1.59, pulse),
          'ZYX',
        )
      }
      const u = MathUtils.clamp(dt / 0.735, 0, 1)
      for (const [i, spark] of sparks.entries()) {
        const s = i % 2 ? 1 : -1
        const j = Math.floor(i / 2)
        const angle = 2.094 * j + u * 3.21
        const radius = 0.247 * Math.sin(Math.PI * u)
        spark.position.set(
          s * (1.234 + radius * Math.cos(angle)),
          1.315 + 1.69 * u + radius * Math.sin(angle),
          0.17 + radius * Math.cos(angle + 0.7),
        )
        spark.rotation.set(-0.31, 0.4 * Math.cos(angle), u * 2.92 + i)
        spark.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * u) ** 0.61))
      }
      pack?.(t)
      wear(t, phase, motion)
    },
  }
}
