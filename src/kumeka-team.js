import { CatmullRomCurve3, MathUtils, SphereGeometry, TubeGeometry, Vector3 } from 'three'
import { accessory, dress } from './accessories.js'
import { ball, geometry, group, lathe, line, part, ring, shade } from './toys.js'

const sides = [-1, 1]
const blue = 0x4267ed
const sky = 0x5592ff
const ink = 0x100d2b
const indigo = 0x302977
const rib = 0x211d56
const orange = 0xfa6113

// Use the arc-length UV for the stripes so they follow the curl all the way to the tip.
function horn(head, s, bare) {
  const shape = geometry('kumeka-horn-' + s, () => {
    const spine = new CatmullRomCurve3(
      [
        [0, -0.062, 0],
        [0.103, 0.112, -0.015],
        [0.111, 0.21, -0.03],
        [0.032, 0.343, -0.023],
        [0.052, 0.442, 0],
        [0.158, 0.541, 0.035],
      ].map(([x, y, z]) => new Vector3(x * s, y, z)),
    )
    const tube = new TubeGeometry(spine, 40, 1, 14, false)
    const { position, normal, uv } = tube.attributes
    const point = new Vector3(),
      radial = new Vector3()
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i)
      spine.getPointAt(u, point)
      point.addScaledVector(
        radial.fromBufferAttribute(normal, i),
        0.099 * (1 - 0.8 * u) * (1 - MathUtils.smoothstep(u, 0.937, 1)),
      )
      position.setXYZ(i, point.x, point.y, point.z)
    }
    tube.computeVertexNormals()
    return tube
  })
  const curl = part(head, shape, blue, s * (bare ? 0.235 : 0.421), bare ? 0.363 : 0.195, -0.045)
  curl.finish = 'kumekaHorn'
  if (!bare) {
    curl.rotation.z = -s * 0.945
    curl.scale.setScalar(0.65)
  }
}

function tuft(parent, x, y, z, size, angle) {
  const lock = lathe(parent, blue, x, y, z, [
    [0, -0.065],
    [0.08, -0.025],
    [0.093, 0.023],
    [0.065, 0.107],
    [0.026, 0.161],
    [0, 0.193],
  ])
  lock.scale.set(size, size, size * 0.82)
  lock.rotation.z = angle
}

// Lift the corners of the grin while wrapping the teeth around the muzzle.
function arc(parent, color, y, z, width, height, depth) {
  const shape = geometry('kumeka-smile-' + color, () => {
    const mesh = new SphereGeometry(0.5, 32, 18)
    const v = mesh.attributes.position
    for (let i = 0; i < v.count; i++) {
      const x = width * v.getX(i)
      v.setXYZ(i, x, height * v.getY(i) + 1.14 * x * x, depth * v.getZ(i) - 1.22 * x * x)
    }
    mesh.computeVertexNormals()
    return mesh
  })
  part(parent, shape, color, 0, y, z)
}

function face(head, bare) {
  const fur = lathe(head, blue, 0, 0, 0, [
    [0, -0.639],
    [0.141, -0.589],
    [0.328, -0.471],
    [0.464, -0.338],
    [0.52, -0.185],
    [0.51, -0.047],
    [0.459, 0.077],
    [0.397, 0.225],
    [0.348, 0.341],
    [0.278, 0.434],
    [0.174, 0.49],
    [0, 0.507],
  ])
  fur.scale.z = 0.921
  if (bare) {
    for (const i of [-1, 0, 1])
      tuft(head, i * 0.112, 0.429 - Math.abs(i) * 0.014, 0.112, i ? 0.816 : 1, -0.282 - i * 0.35)
  }
  const eyes = sides.map((s) => {
    horn(head, s, bare)
    const ear = group(head, 0.386 * s, 0.199, -0.018)
    ear.rotation.z = -s * (bare ? 0.902 : 1.415)
    const profile = [
      [0, -0.151],
      [0.123, -0.09],
      [0.151, 0.017],
      [0.118, 0.139],
      [0.067, 0.236],
      [0, 0.331],
    ]
    const shell = lathe(ear, sky, 0, 0, 0, profile)
    shell.scale.z = 0.682
    const inset = lathe(ear, 0x211d56, 0, 0.019, 0.069, profile)
    inset.scale.set(0.53, 0.719, 0.414)
    if (s === -1) {
      const hoop = ring(ear, 0xffac27, -0.115, 0.033, 0.025, 0.073, 0.019)
      hoop.rotation.set(0, 0.56, -0.68)
      hoop.finish = 'gloss'
    }
    tuft(head, s * 0.45, -0.105, 0.046, 0.77, -s * 2.35)
    const eye = group(head, s * 0.164, 0.132, 0.366)
    eye.rotation.set(-0.299, s * 0.356, 0, 'YXZ')
    ball(eye, ink, 0, 0, 0, 0.216, 0.222, 0.134)
    ball(eye, 0xfffcf6, 0, 0.003, 0.013, 0.198, 0.208, 0.136)
    ball(eye, ink, -s * 0.027, -0.015, 0.069, 0.118, 0.14, 0.048)
    ball(eye, 0xffffff, -s * 0.026 - 0.019, 0.019, 0.092, 0.036).finish = 'aether'
    const brow = group(head, s * 0.171, 0.289, 0.284)
    brow.rotation.set(-0.402, s * 0.451, -0.182 * s, 'YXZ')
    line(
      brow,
      ink,
      [
        [-0.081, 0.002, 0],
        [0, 0.023, 0.014],
        [0.08, -0.002, 0],
      ],
      0.021,
    )
    ball(head, orange, 0.034 * s, 0.071, 0.463, 0.099, 0.058, 0.085).rotation.z = s * 0.316
    return eye
  })
  const smile = group(head, 0, -0.013, 0.473)
  line(
    smile,
    ink,
    [
      [-0.203, 0.039, -0.08],
      [-0.13, -0.008, -0.025],
      [0, -0.023, 0],
      [0.13, 0.002, -0.025],
      [0.207, 0.048, -0.08],
    ],
    0.013,
  )
  const grin = group(head, 0, 0.012, 0.457)
  arc(grin, ink, -0.134, 0.023, 0.502, 0.209, 0.102)
  arc(grin, 0x9151ae, -0.197, 0.06, 0.25, 0.062, 0.04)
  arc(grin, 0xffffff, -0.082, 0.064, 0.421, 0.077, 0.04)
  tuft(head, 0, -0.292, 0.398, 0.765, 2.978)
  return { eyes, smile, grin }
}

function hoodie(body) {
  const pullover = lathe(body, indigo, 0, 0, 0, [
    [0, 0.413],
    [0.488, 0.424],
    [0.613, 0.522],
    [0.703, 0.61],
    [0.721, 0.737],
    [0.707, 0.878],
    [0.697, 1.112],
    [0.711, 1.281],
    [0.654, 1.418],
    [0.483, 1.53],
    [0, 1.55],
  ])
  pullover.scale.z = 0.818
  pullover.finish = 'kumekaHoodie'
  const hem = lathe(body, rib, 0, 0.491, 0, [
    [0, -0.06],
    [0.588, -0.06],
    [0.637, -0.032],
    [0.641, 0.049],
    [0.621, 0.072],
    [0, 0.072],
  ])
  hem.scale.z = 0.832
  ball(body, rib, 0, 1.44, -0.138, 1.519, 0.533, 0.983)
  const rim = (s) => [
    [s * 0.358, 1.452, 0.437],
    [s * 0.624, 1.541, 0.223],
    [s * 0.64, 1.574, -0.179],
    [s * 0.4, 1.566, -0.395],
  ]
  const back = [0, 1.556, -0.452]
  line(body, indigo, [back, ...rim(-1).reverse(), [0, 1.304, 0.513], ...rim(1), back], 0.096)
  for (const s of sides) {
    line(
      body,
      ink,
      [
        [s * 0.171, 1.368, 0.553],
        [s * 0.168, 1.273, 0.592],
        [s * 0.182, 1.142, 0.587],
      ],
      0.012,
    )
    ball(body, rib, s * 0.182, 1.14, 0.587, 0.041, 0.071, 0.039)
    line(
      body,
      rib,
      [
        [s * 0.209, 0.717, 0.566],
        [s * 0.289, 0.651, 0.541],
        [s * 0.427, 0.588, 0.43],
      ],
      0.016,
    )
  }
}

function arm(body, s) {
  const shoulder = group(body, s * 0.58, 1.377, 0.084)
  ball(shoulder, indigo, 0, -0.158, 0, 0.403, 0.669, 0.406)
  const elbow = group(shoulder, 0, -0.415, 0)
  ball(elbow, indigo, 0, -0.117, 0, 0.43, 0.612, 0.434)
  ball(elbow, rib, 0, -0.333, 0, 0.382, 0.17, 0.384)
  const hand = group(elbow, 0, -0.495, 0)
  ball(hand, blue, 0, 0, 0, 0.251, 0.332, 0.271)
  for (const j of [-1, 0, 1]) {
    const finger = ball(hand, sky, -0.016 * s, -0.136 + j * j * 0.025, 0.086 * j, 0.166, 0.265, 0.109)
    finger.rotation.z = -s * 0.177
  }
  ball(hand, blue, -s * 0.11, 0, 0.092, 0.137, 0.218, 0.134).rotation.z = -0.366 * s
  return { shoulder, elbow, hand }
}

export function kumekaTeam(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.596, 1.486, 0.014, 0.544)
  ball(body, blue, 0, 0.537, 0, 1.079, 0.674, 0.84)
  hoodie(body)
  const head = group(body, 0, 1.897, 0.087)
  const { eyes, smile, grin } = face(head, !look.hats || look.hats === 'none')
  const arms = sides.map((s) => arm(body, s))
  const feet = sides.map((s) => {
    const hip = group(root, s * 0.296, 0.562, 0)
    const leg = ball(hip, blue, 0, -0.18, 0, 0.401, 0.572, 0.391)
    const foot = group(hip)
    ball(foot, blue, 0, 0, 0.043, 0.336, 0.205, 0.437)
    for (const j of [-1, 0, 1]) ball(foot, sky, j * 0.093, -0.034, 0.193, 0.133, 0.139, 0.184)
    return { hip, foot, leg }
  })
  const harness = group(body, 0, 1.052, -0.807)
  harness.scale.setScalar(0.9)
  const rack = group(body, 0, 1.559, -1.035)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'kumeka-team')
  let pickup = -Infinity
  return {
    base,
    root,
    arms,
    feet,
    harness,
    rack,
    grin,
    collect(t) {
      pickup = t
    },
    animate(t, phase, motion, jump, turn) {
      const dt = t - pickup
      const joy = MathUtils.smoothstep(dt, 0, 0.185) * (1 - MathUtils.smoothstep(dt, 0.272, 0.634))
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const rise = jump + 0.078 * pass ** 2 + 0.016 * Math.sin(t * 3)
      const roll = 0.06 * pass - 0.124 * turn + 0.019 * Math.sin(t * 1.76)
      const lean = 0.12 * motion - 0.04 * joy
      body.position.set(0.69 * roll, rise, -0.6 * lean)
      body.rotation.set(lean, -0.109 * step, roll, 'YXZ')
      head.rotation.set(
        -0.339 - 0.095 * motion - 0.053 * joy,
        0.075 * Math.sin(1.63 * t) + 0.163 * turn,
        -0.43 * roll + 0.044 * joy,
        'YXZ',
      )
      const blink = 1 - 0.918 * Math.max(0, Math.cos(t * 2.196 + 1.57)) ** 382
      for (const eye of eyes) eye.scale.y = blink * (1 + 0.115 * joy)
      smile.scale.setScalar(Math.max(0.001, 1 - joy * 2))
      grin.scale.setScalar(Math.max(0.001, joy))
      for (const [i, s] of sides.entries()) {
        const { shoulder, elbow } = arms[i]
        shoulder.rotation.set(
          MathUtils.lerp(s * 0.578 * step - 0.129 - 0.038 * Math.sin(3 * t), -1.487, joy),
          0,
          s * MathUtils.lerp(0.251 + 0.17 * motion + 2.55 * jump, 0.342, joy),
          'ZXY',
        )
        elbow.rotation.x = -0.22 - 1.54 * joy
        const { hip, foot, leg } = feet[i]
        hip.position.y = 0.562 + rise
        const lift = Math.max(0, s * pass)
        const reach = s * (0.058 * (1 - motion) + 0.421 * step)
        const height = hip.position.y - (0.103 + jump + 0.264 * lift)
        const stride = Math.atan2(reach, height)
        hip.rotation.x = -stride
        foot.position.y = -Math.hypot(reach, height)
        leg.position.y = 0.5 * foot.position.y
        leg.scale.y = 0.129 - foot.position.y
        foot.rotation.set(stride - 0.62 * lift * s * step, s * 0.125, 0)
      }
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
