import { CatmullRomCurve3, MathUtils, SphereGeometry, TubeGeometry, Vector3 } from 'three'
import { accessory, dress } from './accessories.js'
import { ball, box, cyl, geometry, group, lathe, line, part, ring, shade, TAU } from './toys.js'

const sides = [-1, 1]
const skin = 0xffc798
const hair = 0x251e29
const ink = 0x241623
const brown = 0x513028
const shirt = 0x972342
const seam = 0x771837
const cream = 0xfff4dd
const denim = 0x2b3854

// Sweep a tapered lock along a parting, keeping the cross section in the plane of the face.
function lock(head, s, color, points, radii, depth) {
  const shape = geometry('eno-lock-' + s + ':' + points + ':' + radii + ':' + depth, () => {
    const path = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x * s, y, z)))
    const mesh = new TubeGeometry(path, 24, 1, 12, false)
    const { position, uv } = mesh.attributes
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i)
      const center = path.getPoint(u)
      const tangent = path.getTangent(u)
      const t = u * (radii.length - 1)
      const j = Math.min(radii.length - 2, Math.floor(t))
      const r = MathUtils.lerp(radii[j], radii[j + 1], t - j)
      const a = uv.getY(i) * TAU
      const w = (r * Math.cos(a)) / Math.hypot(tangent.x, tangent.y)
      position.setXYZ(
        i,
        center.x - tangent.y * w,
        center.y + tangent.x * w,
        center.z - depth * r * Math.sin(a),
      )
    }
    mesh.computeVertexNormals()
    return mesh
  })
  part(head, shape, color, 0, 0, 0)
}

function haircut(head, bare) {
  ball(head, hair, 0, -0.013, -0.179, 1.486, 1.403, 1.169)
  const top = group(head)
  if (!bare) top.scale.y = 0.8
  for (const s of sides) {
    ball(head, hair, s * 0.452, -0.239, -0.239, 0.515, 0.842, 0.655).rotation.z = -s * 0.237
    ball(head, hair, s * 0.633, 0.048, 0.154, 0.174, 0.619, 0.354).rotation.z = -s * 0.052
    ball(top, hair, s * 0.227, 0.405, -0.013, 0.968, 0.709, 1.096).rotation.z = -s * 0.343
    lock(
      top,
      s,
      hair,
      [
        [0.005, 0.577, 0.269],
        [0.193, 0.672, 0.257],
        [0.48, 0.519, 0.24],
        [0.682, 0.255, 0.128],
        [0.776, 0.046, 0.017],
      ],
      [0.082, 0.128, 0.179, 0.116, 0.006],
      1.61,
    )
    lock(
      top,
      s,
      0x302531,
      [
        [0.008, 0.535, 0.435],
        [0.153, 0.588, 0.491],
        [0.361, 0.453, 0.507],
        [0.531, 0.268, 0.412],
        [0.729, 0.121, 0.293],
      ],
      [0.044, 0.115, 0.138, 0.123, 0.006],
      1.02,
    )
    lock(
      top,
      s,
      hair,
      [
        [0.014, 0.547, 0.486],
        [0.164, 0.544, 0.55],
        [0.316, 0.381, 0.568],
        [0.454, 0.245, 0.526],
        [0.633, 0.155, 0.395],
      ],
      [0.026, 0.061, 0.067, 0.057, 0.003],
      0.87,
    )
    lock(
      top,
      s,
      0x503947,
      [
        [0.073, 0.635, 0.534],
        [0.217, 0.62, 0.585],
        [0.351, 0.503, 0.624],
        [0.494, 0.321, 0.545],
        [0.62, 0.222, 0.454],
      ],
      [0.003, 0.013, 0.012, 0.009, 0.002],
      0.7,
    )
  }
}

function spectacles(head) {
  const metal = 0xbc9866
  const frames = group(head, 0, 0.05, 0.638)
  for (const s of sides) {
    const lens = group(frames, s * 0.282, 0, 0)
    lens.rotation.y = s * 0.256
    const points = []
    for (let i = 0; i <= 36; i++) {
      const a = (TAU * i) / 36
      const edge = (v) => Math.sign(v) * Math.abs(v) ** 0.704
      const y = edge(Math.sin(a))
      points.push([0.237 * edge(Math.cos(a)) * (1 + 0.1 * y), 0.159 * y, 0])
    }
    line(lens, metal, points, 0.014).finish = 'gloss'
    line(
      frames,
      metal,
      [
        [s * 0.506, 0.033, -0.056],
        [s * 0.621, 0.043, -0.208],
        [s * 0.684, 0.036, -0.567],
      ],
      0.016,
    ).finish = 'gloss'
    ball(frames, 0xf4daac, s * 0.521, 0.035, -0.068, 0.046)
  }
  line(
    frames,
    metal,
    [
      [-0.064, 0.049, 0.062],
      [0, 0.078, 0.073],
      [0.064, 0.049, 0.062],
    ],
    0.014,
  ).finish = 'gloss'
  line(
    frames,
    metal,
    [
      [-0.263, 0.17, 0.002],
      [0, 0.171, 0.035],
      [0.263, 0.17, 0.002],
    ],
    0.011,
  ).finish = 'gloss'
  return frames
}

function smile(head) {
  const mouth = group(head, 0, -0.304, 0.548)
  mouth.rotation.x = 0.45
  function arc(color, y, z, w, h, d) {
    const mesh = geometry('eno-smile-' + color, () => {
      const shape = new SphereGeometry(0.5, 32, 16)
      const v = shape.attributes.position
      for (let i = 0; i < v.count; i++) {
        const x = w * v.getX(i)
        v.setXYZ(i, x, h * v.getY(i) + 1.104 * x * x, d * v.getZ(i) - 0.682 * x * x)
      }
      shape.computeVertexNormals()
      return shape
    })
    part(mouth, mesh, color, 0, y, z)
  }
  arc(0x59202b, 0, 0, 0.456, 0.144, 0.082)
  arc(0xe67472, -0.038, 0.036, 0.216, 0.031, 0.018)
  arc(0xfff9ea, 0.023, 0.04, 0.389, 0.072, 0.036)
  return mouth
}

function portrait(head, look) {
  const face = lathe(head, skin, 0, 0, 0, [
    [0, -0.637],
    [0.175, -0.617],
    [0.335, -0.567],
    [0.504, -0.46],
    [0.622, -0.297],
    [0.669, -0.151],
    [0.68, 0.016],
    [0.66, 0.223],
    [0.586, 0.399],
    [0.457, 0.522],
    [0.289, 0.596],
    [0, 0.65],
  ])
  face.scale.z = 0.895
  haircut(head, !look.hats || look.hats === 'none')
  const eyes = []
  for (const s of sides) {
    ball(head, skin, s * 0.671, -0.112, 0.028, 0.253, 0.361, 0.237)
    ball(head, 0xe68865, s * 0.715, -0.104, 0.115, 0.113, 0.193, 0.068)
    const eye = group(head, s * 0.255, 0.052, 0.563)
    eye.rotation.y = 0.383 * s
    ball(eye, ink, 0, 0, 0, 0.149, 0.174, 0.055)
    ball(eye, 0xffffff, -0.022, 0.033, 0.026, 0.045).finish = 'aether'
    eyes.push(eye)
    lock(
      head,
      s,
      brown,
      [
        [0.109, 0.248, 0.57],
        [0.186, 0.269, 0.559],
        [0.269, 0.265, 0.527],
        [0.364, 0.228, 0.492],
      ],
      [0.006, 0.032, 0.029, 0.004],
      0.84,
    )
    const cheek = ball(head, 0xf68b6f, s * 0.405, -0.176, 0.473, 0.167, 0.067, 0.028)
    cheek.rotation.set(0.262, s * 0.608, 0, 'YXZ')
    lock(
      head,
      s,
      brown,
      [
        [0.012, -0.16, 0.611],
        [0.083, -0.16, 0.61],
        [0.185, -0.184, 0.588],
        [0.248, -0.233, 0.543],
      ],
      [0.017, 0.043, 0.033, 0.004],
      0.81,
    )
  }
  ball(head, 0xffac7c, 0, -0.078, 0.596, 0.153, 0.104, 0.126)
  const mouth = smile(head)
  const frames = !look.glasses || look.glasses === 'none' ? spectacles(head) : null
  return { eyes, mouth, frames }
}

function tee(body) {
  const fabric = lathe(body, shirt, 0, 0, 0, [
    [0, 0.517],
    [0.498, 0.519],
    [0.549, 0.559],
    [0.564, 0.657],
    [0.554, 0.905],
    [0.53, 1.191],
    [0.493, 1.336],
    [0.382, 1.439],
    [0.203, 1.489],
    [0, 1.492],
  ])
  fabric.scale.z = 0.825
  ring(body, seam, 0, 0.582, 0, 0.548, 0.019).scale.y *= 0.825
  ring(body, seam, 0, 1.456, 0, 0.32, 0.045).scale.y *= 0.84
  // The nine cream dots of the tee wrap around the torso.
  const diameters = [0.093, 0.081, 0.15, 0.135, 0.087, 0.073, 0.152, 0.151, 0.117]
  for (const [i, d] of diameters.entries()) {
    const angle = (i * TAU) / diameters.length
    const x = 0.223 * Math.sin(angle),
      y = 1 + 0.221 * Math.cos(angle)
    const z = (0.452 - 0.072 * (y - 1)) * Math.sqrt(1 - (x / 0.546) ** 2)
    ball(body, cream, x, y, z, d, d, 0.038).rotation.set(-0.081, x * 1.72, 0, 'YXZ')
  }
}

function arm(body, s) {
  const shoulder = group(body, s * 0.476, 1.292, 0.063)
  lathe(shoulder, shirt, 0, 0, 0, [
    [0, -0.291],
    [0.169, -0.291],
    [0.185, -0.264],
    [0.192, -0.094],
    [0.179, 0.004],
    [0.135, 0.083],
    [0.064, 0.131],
    [0, 0.143],
  ])
  ring(shoulder, seam, 0, -0.28, 0, 0.174, 0.016)
  ball(shoulder, skin, 0, -0.317, 0, 0.272, 0.352, 0.273)
  const elbow = group(shoulder, 0, -0.388, 0)
  ball(elbow, skin, 0, -0.122, 0, 0.274, 0.464, 0.281)
  const hand = group(elbow, 0, -0.337, 0)
  ball(hand, skin, 0, 0, 0, 0.308, 0.32, 0.321)
  ball(hand, skin, -s * 0.105, 0.036, 0.103, 0.143, 0.191, 0.132)
  return { shoulder, elbow, hand }
}

function microphone(hand) {
  const grip = group(hand, 0, 0, 0.052)
  cyl(grip, ink, 0, 0.046, 0, 0.052, 0.548, 1.355)
  ring(grip, 0x5c5361, 0, -0.214, 0, 0.054, 0.009)
  cyl(grip, 0x484452, 0, 0.292, 0, 0.086, 0.082)
  const mic = ball(grip, 0xb7b5c3, 0, 0.421, 0, 0.282, 0.299, 0.282)
  for (let i = -2; i <= 2; i++) {
    ring(grip, i === 0 ? 0xe1e0e6 : 0x85818d, 0, 0.421 + i * 0.039, 0, 0.14 - i * i * 0.005, 0.008)
  }
  return { mic, grip }
}

function leg(root, s) {
  const hip = group(root, s * 0.237, 0.565, 0)
  const leg = cyl(hip, denim, 0, -0.178, 0, 0.173, 0.434, 1.16)
  const foot = group(hip)
  box(foot, 0xe4cbb5, 0, -0.091, 0.055, 0.407, 0.128, 0.538, 0.063)
  box(foot, cream, 0, -0.005, 0.055, 0.401, 0.223, 0.529, 0.11)
  for (const z of [0.147, 0.208]) box(foot, seam, 0, 0.099, z, 0.205, 0.037, 0.036, 0.018)
  ring(foot, 0x404c67, 0, 0.14, 0, 0.15, 0.043)
  return { hip, leg, foot }
}

export function ecosystemCall(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.4, 1.48, 0.014, 0.53)
  ball(body, denim, 0, 0.563, 0, 1.003, 0.498, 0.793)
  tee(body)
  const head = group(body, 0, 2.044, 0.055)
  const { eyes, mouth, frames } = portrait(head, look)
  const arms = sides.map((s) => arm(body, s))
  const { mic, grip } = microphone(arms[0].hand)
  const feet = sides.map((s) => leg(root, s))
  const harness = group(body, 0, 0.991, -0.692)
  harness.scale.setScalar(0.91)
  const pack = accessory(harness, look.backpacks)
  const rack = group(body, 0, 1.581, -0.89)
  const wear = dress(root, head, look, 'ecosystem-call')
  let pickup = -Infinity
  return {
    base,
    root,
    rack,
    feet,
    arms,
    harness,
    mic,
    mouth,
    frames,
    collect(t) {
      pickup = t
    },
    animate(t, phase, motion, jump, turn) {
      const dt = t - pickup
      const talk = MathUtils.smoothstep(dt, 0, 0.16) * (1 - MathUtils.smoothstep(dt, 0.335, 0.585))
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const idle = Math.sin(3 * t)
      const rise = jump + 0.083 * pass ** 2 + 0.015 * idle
      const roll = 0.061 * pass - 0.117 * turn + 0.018 * Math.sin(1.7 * t)
      const lean = 0.122 * motion
      body.position.set(0.67 * roll, rise, -0.67 * lean)
      body.rotation.set(lean, -0.105 * step, roll, 'YXZ')
      head.rotation.set(
        -0.303 - 0.094 * motion + 0.018 * idle + 0.084 * talk,
        0.181 * turn + 0.071 * Math.sin(1.66 * t) - 0.164 * talk,
        -0.42 * roll + 0.062 * talk,
        'YXZ',
      )
      const blink = 1 - 0.93 * Math.max(0, Math.sin(t * 2.35)) ** 360
      for (const eye of eyes) eye.scale.y = blink * (1 - 0.29 * talk)
      mouth.scale.y = 0.834 + talk * (0.494 + 0.22 * Math.sin(36 * t))
      const speaker = arms[0]
      speaker.shoulder.rotation.set(
        MathUtils.lerp(-0.504 - 0.229 * step, -1.305, talk),
        0,
        -0.354 + 0.433 * talk,
        'ZXY',
      )
      speaker.elbow.rotation.x = -0.57 - 0.423 * talk
      grip.quaternion.multiplyQuaternions(speaker.shoulder.quaternion, speaker.elbow.quaternion).invert()
      grip.rotateZ(0.288 - 0.625 * talk)
      grip.rotateX(0.122 + 0.291 * talk)
      arms[1].shoulder.rotation.set(
        0.63 * step - 0.178,
        0,
        MathUtils.lerp(0.266 + 0.24 * motion + 2.55 * jump, 1.566, talk),
        'ZXY',
      )
      arms[1].elbow.rotation.set(-0.174 - 0.36 * talk, 0, talk * (0.83 + 0.18 * Math.sin(t * 16)))
      for (const [i, s] of sides.entries()) {
        const { hip, foot, leg } = feet[i]
        hip.position.y = 0.565 + rise
        const lift = Math.max(0, s * pass)
        const height = hip.position.y - (0.155 + jump + 0.269 * lift)
        const reach = s * (0.056 * (1 - motion) + 0.416 * step)
        const stride = Math.atan2(reach, height)
        hip.rotation.x = -stride
        foot.position.y = -Math.hypot(reach, height)
        leg.position.y = foot.position.y * 0.5
        leg.scale.y = 0.049 - foot.position.y
        foot.rotation.set(stride - 0.58 * s * step * lift, s * 0.107, 0)
      }
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
