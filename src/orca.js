import { MathUtils, SphereGeometry } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, geometry, group, line, part, ring, shade } from './toys.js'

const sides = [-1, 1]
const navy = 0x112341
const gold = 0xffc520

// Sweep a rounded fin backwards, tapering its thickness towards the tip.
// The same shape forms the dorsal fin and the two horizontal tail flukes.
function fin(parent, x, y, z) {
  const shape = geometry('orcaFin', () => {
    const mesh = new SphereGeometry(0.5, 28, 20)
    const { position: v, normal: n } = mesh.attributes
    for (let i = 0; i < v.count; i++) {
      const t = v.getY(i) + 0.5
      const taper = 1.35 - 0.79 * t
      const x = v.getX(i),
        z = v.getZ(i)
      v.setXYZ(i, x * taper, t, z * taper - 0.51 * t * t)
      // Transform the original normals to keep the sphere seam smooth.
      const dy = 0.79 * x * n.getX(i) + (0.79 * z + 1.02 * t) * n.getZ(i)
      n.setY(i, n.getY(i) * taper + dy)
    }
    mesh.normalizeNormals()
    return mesh
  })
  return part(parent, shape, navy, x, y, z, 0.279, 0.616, 0.581)
}

function face(head) {
  const shape = geometry('orcaHead', () => new SphereGeometry(0.5, 48, 32))
  part(head, shape, navy, 0, 0, 0, 1.56, 1.306, 1.46).finish = 'orcaFace'
  const eyes = sides.map((s) => {
    const socket = group(head, 0.288 * s, -0.02, 0.677)
    socket.rotation.y = 0.36 * s
    const eye = group(socket)
    ball(eye, 0x79ecff, 0, 0, 0, 0.226, 0.277, 0.062)
    ball(eye, 0x071326, 0, 0.005, 0.018, 0.208, 0.256, 0.079).finish = 'iris'
    ball(eye, 0xffffff, -0.03, 0.048, 0.052, 0.075).finish = 'aether'
    ball(eye, 0xceffff, 0.039, -0.034, 0.055, 0.032).finish = 'aether'
    const happy = group(socket, 0, 0, 0.008)
    line(
      happy,
      0xb6fcff,
      [
        [-0.09, -0.025, 0],
        [0, 0.038, 0.015],
        [0.09, -0.025, 0],
      ],
      0.023,
    ).finish = 'aether'
    for (const k of sides) ball(happy, 0xb6fcff, k * 0.09, -0.025, 0, 0.046).finish = 'aether'
    ball(head, 0xff8c98, 0.447 * s, -0.161, 0.568, 0.162, 0.069, 0.04).rotation.set(0.27, s * 0.59, 0, 'YXZ')
    return { eye, happy }
  })
  line(
    head,
    0x081326,
    [
      [-0.143, -0.209, 0.68],
      [0, -0.262, 0.671],
      [0.143, -0.209, 0.68],
    ],
    0.019,
  )
  for (const s of sides) ball(head, 0x081326, s * 0.143, -0.209, 0.68, 0.038)
  return (t, splash) => {
    const blink = 1 - 0.95 * Math.max(0, Math.cos(2.31 * t + 1.6)) ** 380
    for (const { eye, happy } of eyes) {
      eye.scale.setScalar(Math.max(0.001, 1 - splash))
      eye.scale.y *= blink
      happy.scale.setScalar(Math.max(0.001, splash))
    }
  }
}

function scarf(body) {
  const collar = group(body, 0, 1.207, 0.089)
  collar.rotation.x = 0.147
  ring(collar, gold, 0, 0, 0, 0.474, 0.116)
  ring(collar, 0xffe777, 0, -0.04, 0, 0.582, 0.014)
  const knot = group(collar, -0.263, -0.056, 0.483)
  knot.rotation.y = -0.42
  for (const s of sides) {
    const tip = group(knot)
    tip.rotation.z = 0.1 + 0.58 * s
    ball(tip, gold, 0, -0.159, 0, 0.165, 0.4, 0.096)
  }
  ball(knot, 0xffad0e, 0, 0, 0.041, 0.245, 0.226, 0.18)
  return knot
}

function spray(body) {
  return sides.flatMap((s) =>
    [0, 1, 2, 3].map((i) => {
      const drop = group(body)
      const size = [0.193, 0.123, 0.157, 0.081][i]
      ball(drop, i % 2 ? 0x41e8ff : 0x0aaaef, 0, 0, 0, size, size * 1.31, size).finish = 'gloss'
      ball(drop, 0xf2ffff, -size * 0.148, size * 0.279, size * 0.394, size * 0.284).finish = 'aether'
      return { drop, i, s }
    }),
  )
}

export function orca(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  const shadow = shade(base, 0, 0, 2.14, 1.67, 0.013, 0.47)
  const wake = group(root, 0, 0.036, 0)
  ring(wake, 0x3aeaff, 0, 0, 0, 0.697, 0.03)
  ring(wake, 0xc0fcff, 0, 0.003, 0, 0.54, 0.017)
  const belly = ball(body, navy, 0, 0.903, 0, 1.074, 1.249, 1.104)
  belly.rotation.x = 0.32
  belly.finish = 'orcaBelly'
  const tail = group(body, 0, 0.529, -0.254)
  ball(tail, navy, 0, -0.062, -0.242, 0.461, 0.347, 0.779).rotation.x = -0.23
  for (const s of sides) {
    const fluke = fin(tail, 0, -0.108, -0.495)
    fluke.rotation.z = -s * 1.46
    fluke.scale.set(0.166, 0.574, 0.389)
  }
  const arms = sides.map((s) => {
    const shoulder = group(body, s * 0.431, 1.044, 0.073)
    ball(shoulder, navy, 0, -0.265, 0, 0.286, 0.805, 0.428)
    return { shoulder }
  })
  const head = group(body, 0, 1.717, 0.119)
  if (!look.hats || look.hats === 'none') fin(head, 0, 0.451, -0.045)
  const pose = face(head)
  const knot = scarf(body)
  const harness = group(body, 0, 1.16, -0.736)
  harness.scale.setScalar(0.893)
  const rack = group(body, 0, 1.709, -1.011)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'orca')
  const droplets = spray(body)
  const gesture = harvestGesture()
  return {
    base,
    root,
    arms,
    harness,
    rack,
    tail,
    droplets,
    collect: gesture.collect,
    animate(t, phase, motion, jump, turn) {
      const dt = gesture.effectTime(t)
      const splash = gesture.amount(t)
      const bob = Math.sin(t * 3.4)
      const stroke = Math.sin(phase * 0.5) * motion
      const roll = -0.207 * turn + 0.052 * Math.sin(2.24 * t)
      const lean = 0.31 * motion + 0.05 * stroke - 0.09 * splash
      const rise = 0.062 * bob + 0.083 * motion + 0.127 * splash + jump
      body.position.set(1.2 * roll, rise, -1.2 * lean)
      body.rotation.set(lean, 0.065 * Math.sin(t * 2.13), roll, 'YXZ')
      head.rotation.set(-0.334 - 0.14 * motion + 0.034 * bob, 0.14 * turn, -0.53 * roll, 'YXZ')
      tail.rotation.set(
        -0.12 + 0.085 * bob + 0.158 * stroke - Math.max(0, lean),
        0.16 * Math.sin(3 * t) - 0.25 * turn,
        0,
      )
      knot.rotation.z = 0.16 * bob + 0.25 * stroke
      for (const [i, s] of sides.entries()) {
        arms[i].shoulder.rotation.set(
          -0.31 + 0.65 * motion,
          0,
          s * (0.667 + 0.181 * bob + 0.427 * motion + 0.236 * stroke + 1.29 * splash + 1.6 * jump),
          'ZXY',
        )
      }
      shadow.scale.x = 2.14 - 0.87 * rise
      shadow.scale.y = shadow.scale.x * 0.78
      wake.scale.set(1 + 0.09 * bob + 0.29 * splash, 1, 0.91 + 0.32 * motion + 0.28 * splash)
      wake.position.z = -0.24 * motion
      pose(t, splash)
      for (const { drop, s, i } of droplets) {
        const u = MathUtils.clamp((dt - 0.039 * i) / 0.611, 0, 1)
        const height = 4 * u * (1 - u)
        drop.position.set(
          s * (0.71 + (0.26 + 0.091 * i) * u + 0.083 * i),
          1.06 + (1.564 - 0.243 * i) * height,
          0.253 + 0.133 * Math.sin(i + u * 3),
        )
        drop.rotation.z = s * (u * 0.92 - 0.58)
        drop.scale.setScalar(Math.max(0.001, height))
      }
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
