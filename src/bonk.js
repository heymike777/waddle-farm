import * as T from 'three'
import { tailTube } from './tail.js'
import { ball, box, group, lathe, part, shade } from './toys.js'
import { accessory, dress } from './accessories.js'

const orange = 0xff710e
const cream = 0xfff5dc
const ink = 0x32170e
const sides = [-1, 1]

// Shape the muzzle and eyelids as curved solids, including their side profiles.
function sculpt(parent, color, x, y, z, shape) {
  const geo = new T.SphereGeometry(1, 40, 24)
  const v = geo.attributes.position
  for (let i = 0; i < v.count; i++) v.setXYZ(i, ...shape(v.getX(i), v.getY(i), v.getZ(i)))
  geo.computeVertexNormals()
  return part(parent, geo, color, x, y, z)
}

function face(body, hat) {
  // Tip the top of the continuous silhouette towards the farm camera.
  const pivot = 1.86
  const tilt = -0.54
  const fur = lathe(body, orange, 0, 0, 0, [
    [0, 0.57],
    [0.155, 0.58],
    [0.28, 0.615],
    [0.383, 0.68],
    [0.45, 0.765],
    [0.488, 0.882],
    [0.497, 0.985],
    [0.481, 1.126],
    [0.472, 1.266],
    [0.485, 1.4],
    [0.523, 1.52],
    [0.574, 1.65],
    [0.6, 1.765],
    [0.59, 1.866],
    [0.553, 1.965],
    [0.511, 2.067],
    [0.49, 2.167],
    [0.47, 2.243],
    [0.44, 2.29],
    [0.38, 2.33],
    [0.269, 2.36],
    [0.13, 2.372],
    [0, 2.375],
  ])
  // Lathe primitives are cached. Bend only this character's copy.
  fur.shape = fur.shape.clone()
  const positions = fur.shape.attributes.position
  const pt = new T.Vector3(),
    axis = new T.Vector3(1, 0, 0)
  for (let i = 0; i < positions.count; i++) {
    pt.fromBufferAttribute(positions, i)
    pt.z *= 0.91
    const bend = T.MathUtils.smoothstep(pt.y, 0.87, 1.63)
    pt.y -= pivot
    pt.applyAxisAngle(axis, tilt * bend)
    positions.setXYZ(i, pt.x, pt.y + pivot, pt.z)
  }
  fur.shape.computeVertexNormals()
  const head = group(body, 0, pivot, 0)
  head.rotation.x = tilt

  // Soft, lifted cheeks blend into a short projecting snout.
  sculpt(head, cream, 0, -0.205, 0.482, (x, y, z) => {
    const cheek = x * x
    const bridge = Math.exp(-cheek * 9)
    return [
      0.54 * x,
      0.183 * y + 0.12 * cheek + 0.127 * bridge * (0.6 + 0.46 * y),
      0.195 * z - 0.234 * cheek + 0.088 * bridge,
    ]
  })
  const nose = sculpt(head, ink, 0, -0.024, 0.756, (x, y, z) => [
    x * (0.111 + 0.045 * y),
    y * 0.098,
    0.082 * z,
  ])
  nose.finish = 'gloss'
  const ears = []
  for (const s of sides) {
    const ear = group(head, 0.339 * s, 0.359, -0.023)
    ears.push(ear)
    if (!hat || hat === 'none' || hat === 'crown' || hat === 'sprout') {
      if (hat === 'sprout') ear.position.set(0.428 * s, 0.463, -0.066)
      ear.rotation.z = -s * 0.254
      const profile = [
        [0, -0.113],
        [0.159, -0.071],
        [0.16, 0],
        [0.146, 0.092],
        [0.112, 0.208],
        [0.082, 0.288],
        [0.051, 0.33],
        [0.025, 0.347],
        [0, 0.351],
      ]
      lathe(ear, orange, 0, 0, 0, profile).scale.z = 0.76
      const inner = lathe(ear, cream, 0, 0.066, 0.095, profile)
      inner.rotation.x = -0.235
      inner.scale.set(0.61, 0.626, 0.253)
    }
    const brow = ball(head, cream, s * 0.277, 0.26, 0.37, 0.207, 0.114, 0.092)
    brow.rotation.set(-0.41, s * 0.52, -s * 0.45, 'YXZ')
    const eye = sculpt(head, ink, s * 0.195, 0.061, 0.482, (x, y, z) => {
      const edge = 1 - 0.59 * s * x
      return [x * 0.093, y * 0.029 * edge + 0.039 * x * x, z * 0.035 * edge]
    })
    eye.rotation.set(-0.24, s * 0.355, -s * 0.099, 'YXZ')
  }
  return { ears, head }
}

function backpack(body, id) {
  const harness = group(body)
  const crate = group(harness)
  crate.position.set(0, 1.17, -0.734)
  crate.scale.set(0.88, 1, 0.94)
  const rack = group(crate, 0, 0.581, -0.105)
  if (id === 'none') return { harness, rack }
  const packMotion = accessory(crate, id)
  const exchange = id === 'exchange'
  const strap = exchange ? 0x211c23 : 0x88451c
  box(harness, exchange ? strap : 0x85411c, 0, 1.16, -0.382, 0.63, 0.52, 0.223, 0.08)
  // Follow BONK's tapered chest, passing over the shoulder and under the arm.
  for (const s of sides) {
    const path = new T.CatmullRomCurve3(
      [
        exchange ? [0.245, 1.367, -0.57] : [0.38, 1.367, -0.47],
        [0.414, 1.491, -0.236],
        [0.501, 1.515, -0.076],
        [0.533, 1.526, 0.12],
        [0.493, 1.46, 0.29],
        [0.389, 1.32, 0.431],
        [0.31, 1.13, 0.447],
        [0.318, 0.976, 0.374],
        [0.424, 0.871, 0.246],
        [0.49, 0.857, 0.064],
        [0.48, 0.874, -0.114],
        [0.411, 0.917, -0.259],
        exchange ? [0.26, 0.943, -0.554] : [0.39, 0.943, -0.48],
      ].map(([x, y, z]) => new T.Vector3(s * x, y, z)),
    )
    part(harness, new T.TubeGeometry(path, 48, 0.043, 10, false), strap, 0, 0, 0)
    const buckle = group(harness, s * 0.311, 1.143, 0.459)
    buckle.rotation.set(-0.2, s * 0.57, -s * 0.25, 'YXZ')
    box(buckle, 0xffbb39, 0, 0, 0, 0.135, 0.126, 0.065, 0.02).finish = 'gloss'
    box(buckle, exchange ? strap : 0x743410, 0, 0, 0.032, 0.072, 0.063, 0.016, 0.006)
  }
  return { harness, rack, packMotion }
}

function arm(parent, s) {
  const shoulder = group(parent, s * 0.46, 1.351, 0.138)
  ball(shoulder, orange, 0, -0.167, 0, 0.151, 0.476, 0.155)
  const elbow = group(shoulder, 0, -0.35, 0)

  ball(elbow, orange, 0, -0.14, 0, 0.148, 0.424, 0.15)
  const paw = group(elbow, 0, -0.314, 0)
  ball(paw, orange, 0, 0, 0, 0.279, 0.354, 0.323)
  for (let i = -1; i <= 1; i++) ball(paw, orange, s * 0.043, -0.065, i * 0.086, 0.217, 0.216, 0.148)
  ball(paw, orange, -s * 0.035, 0.047, 0.128, 0.162, 0.24, 0.166).rotation.x = -0.74
  return { shoulder, elbow }
}

// A Shiba's tail holds a compact curl above the hips. With a pack, the
// first stretch passes under the bag and the tip curls to one side.
export function shibaTail(body, packed, fur = orange) {
  const { smoothstep, lerp } = T.MathUtils
  const radius = (u) => (0.082 + 0.096 * smoothstep(u, 0.13, 0.66)) * (1 - smoothstep(u, 0.76, 1))
  const { mesh, wag } = tailTube(
    packed ? 1.95 : 1.64,
    radius,
    0.056,
    (ring, _center, follow, t, phase, motion, jump, turn) => {
      const { u } = ring
      const idle = Math.sin(5.3 * t - 0.88 * u + 0.36 * Math.sin(2 * t)) * (0.66 + 0.23 * Math.cos(2.3 * t))
      const run = 0.72 * Math.sin(phase - 1.42 * u)
      const sweep = lerp(idle, run, motion) - 0.51 * turn
      const curl = smoothstep(u, packed ? 0.49 : 0.245, 1)
      const hook = (packed ? 3.42 : 3.82) - 0.83 * motion + 0.27 * Math.sin(4.5 * t - 2 * u) + 0.86 * jump
      const swing = sweep * (0.19 + 0.81 * smoothstep(u, 0.08, 0.44))
      const yaw = packed
        ? lerp(swing, 1.53 + 0.26 * swing, smoothstep(u, 0.64, 0.84))
        : lerp(swing, 1.21 - 0.24 * swing, smoothstep(u, 0.48, 0.79))
      const pitch = packed ? -0.7 * (1 - smoothstep(u, 0.04, 0.34)) + curl * hook : 0.19 + curl * hook
      ring.yaw += (yaw - ring.yaw) * follow
      ring.pitch += (pitch - ring.pitch) * follow
    },
  )
  const { uv } = mesh.attributes
  const colors = new T.BufferAttribute(new Float32Array(uv.count * 3), 3)
  const coat = new T.Color(fur),
    tip = new T.Color(cream),
    color = new T.Color()
  for (let i = 0; i < uv.count; i++) {
    const edge = 0.733 + 0.021 * Math.cos(uv.getX(i) * Math.PI * 6)
    color.lerpColors(coat, tip, smoothstep(1 - uv.getY(i), edge - 0.024, edge + 0.024))
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  mesh.setAttribute('color', colors)
  part(body, mesh, 0xffffff, 0, packed ? 0.681 : 0.77, -0.254).finish = 'bonkTail'
  return wag
}

export function bonk(parent, look = { backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 1.87, 1.23, 0.015, 0.59)
  const { ears, head } = face(body, look.hats)
  const wear = dress(root, head, look, 'bonk')
  const { harness, rack, packMotion } = backpack(body, look.backpacks)
  const wag = shibaTail(body, look.backpacks !== 'none')
  const arms = sides.map((s) => arm(body, s))
  const feet = sides.map((s) => {
    const leg = group(root, s * 0.201, 0.77, 0)
    const shin = ball(leg, orange, 0, -0.31, 0, 0.156, 0.768, 0.163)
    const foot = group(leg, 0, -0.622, 0)
    ball(foot, orange, 0, 0, 0.099, 0.319, 0.285, 0.549)
    ball(foot, orange, 0, 0.042, -0.018, 0.264, 0.3, 0.291)
    return { leg, shin, foot }
  })
  return {
    base,
    root,
    rack,
    harness,
    arms,
    feet,
    animate(t, phase, motion, jump, turn) {
      wear(t, phase, motion)
      packMotion?.(t)
      wag(t, phase, motion, jump, turn)
      const step = Math.sin(phase),
        pass = Math.cos(phase)
      const breath = Math.sin(t * 2.9)
      const bounce = motion * (0.016 + 0.097 * pass * pass)
      const rise = jump + bounce + 0.013 * breath
      const lean = 0.101 * motion + 0.014 * breath
      const roll = 0.023 * Math.sin(t * 2) + 0.041 * pass * motion - 0.123 * turn
      body.rotation.set(lean, 0.13 * turn - 0.038 * step * motion, roll, 'YXZ')
      body.position.set(0.71 * roll, rise, -0.7 * lean)
      for (const [i, s] of sides.entries()) {
        ears[i].rotation.x = 0.034 * breath + 0.102 * motion * Math.sin(2 * phase - 0.41) + 0.47 * jump
        const { shoulder, elbow } = arms[i]
        const swing = s * step * motion
        shoulder.rotation.x = 0.015 + 0.86 * swing + 0.046 * breath
        shoulder.rotation.z = s * (0.58 + 0.04 * motion + 0.17 * Math.max(0, swing) + 2.72 * jump)
        elbow.rotation.z = -s * (0.36 + 0.33 * Math.max(0, -swing))
        elbow.rotation.x = -0.91 - 0.18 * motion + 0.11 * swing
        const { leg, shin, foot } = feet[i]
        const lift = Math.max(0, s * pass) * motion
        const reach = 0.476 * s * step * motion + s * 0.109 * (1 - motion) + 0.53 * jump
        const height = 0.62 + bounce + 0.013 * breath - 0.27 * lift
        const stride = Math.atan2(reach, height)
        const length = Math.hypot(reach, height)
        leg.position.y = 0.77 + rise
        leg.rotation.x = -stride
        shin.position.y = -0.5 * length
        shin.scale.y = length + 0.165
        foot.position.y = -length
        foot.rotation.set(stride - 0.83 * lift * s * step, s * 0.132, 0)
      }
    },
  }
}
