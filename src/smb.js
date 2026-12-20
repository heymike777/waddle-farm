import { BufferAttribute, Color, MathUtils, PlaneGeometry, Quaternion, Vector3 } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, box, cyl, geometry, group, lathe, line, part, ring, shade, TAU } from './toys.js'

const sides = [-1, 1]
const red = 0xc12721
const cocoa = 0x48251e
const peach = 0xffae6d
const yellow = 0xffbf12
const fleece = 0x292331
const rib = 0x171420

// Wrap a single shield around the cheeks. Both rims and all the coloured
// panels use the same profile, including the cutout over the nose.
function shield(x, v) {
  const u = Math.abs(x) / 0.585
  const corner = 0.068 * u ** 12
  const bottom = -0.07 + 0.193 * Math.exp(-((x / 0.099) ** 2)) + corner
  const top = 0.274 - 0.042 * u ** 2 - corner
  return [x, MathUtils.lerp(bottom, top, v), 0.794 - 0.323 * u ** 2 + 0.018 * Math.sin(Math.PI * v)]
}

function sunglasses(head) {
  const visor = group(head)
  const frame = 0xea3025
  const lens = geometry('smb-lens', () => {
    const stripes = [0xff5824, 0xff9e14, 0xffd139, 0x52c983, 0x1870cf, 0x64279c].map((c) => new Color(c))
    const panel = new PlaneGeometry(1, 1, 12 * stripes.length, 4)
    const p = panel.attributes.position
    for (let i = 0; i < p.count; i++) {
      p.setXYZ(i, ...shield(1.17 * p.getX(i), p.getY(i) + 0.5))
    }
    panel.computeVertexNormals()
    // Share normals across the shield, but keep the edges of the bands sharp.
    const mesh = panel.toNonIndexed()
    const { uv } = mesh.attributes
    const colors = new BufferAttribute(new Float32Array(uv.count * 3), 3)
    for (let i = 0; i < uv.count; i += 3) {
      const center = (uv.getX(i) + uv.getX(i + 1) + uv.getX(i + 2)) / 3
      const color = stripes[Math.floor(Math.abs(2 * center - 1) * stripes.length)]
      for (let j = i; j < i + 3; j++) colors.setXYZ(j, color.r, color.g, color.b)
    }
    mesh.setAttribute('color', colors)
    return mesh
  })
  part(visor, lens, 0xffffff, 0, 0, 0).finish = 'smbLens'
  const rim = []
  for (const s of sides) {
    for (let i = -16; i <= 16; i++) rim.push(shield((s * i * 0.585) / 16, (s + 1) / 2))
    rim.push([s * 0.601, 0.081, 0.442])
    const arm = group(visor, s * 0.622, 0.076, 0.254)
    arm.rotation.y = -s * 0.202
    box(arm, 0x981e19, 0, 0, 0, 0.067, 0.086, 0.455)
    box(arm, frame, 0, 0, 0.16, 0.087, 0.124, 0.15)
    ball(arm, yellow, s * 0.045, 0, 0.165, 0.022, 0.037, 0.037)
  }
  line(visor, frame, [...rim, rim[0]], 0.023).finish = 'gloss'
  return visor
}

function hibiscus(head) {
  const bloom = group(head, -0.54, 0.426, 0.321)
  bloom.rotation.set(-0.41, -0.456, 0.18, 'YXZ')
  for (const angle of [2.05, 1.31]) {
    const leaf = group(bloom, 0, 0, -0.046)
    leaf.rotation.z = angle
    ball(leaf, 0x579320, 0, 0.233, 0, 0.221, 0.5, 0.08)
    ball(leaf, 0x95c539, 0, 0.293, 0.037, 0.013, 0.322, 0.017)
  }
  const petal = geometry('smb-hibiscus', () => {
    const mesh = new PlaneGeometry(1, 1, 12, 9)
    const p = mesh.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) * 2,
        v = p.getY(i) + 0.5
      const w = 0.155 * Math.sin(Math.PI * (0.012 + 0.982 * v)) ** 0.58
      const edge = 0.341 - 0.021 * u * u * (1 - v)
      const fold = 0.045 * u * u + 0.01 * Math.cos(10 * u)
      p.setXYZ(i, u * w, edge * v, v * (0.24 - 0.134 * v + (fold + 0.031 * u) * (1 - v * v)))
    }
    mesh.computeVertexNormals()
    return mesh
  })
  for (let i = 0; i < 5; i++) {
    const lobe = group(bloom)
    lobe.rotation.z = (TAU * i) / 5
    part(lobe, petal, 0xff3420, 0, 0, 0)
    ball(lobe, 0xe52310, 0, 0.181, 0.042, 0.278, 0.295, 0.09)
  }
  ball(bloom, 0x891314, 0, 0, 0.064, 0.143)
  line(
    bloom,
    0xf55f18,
    [
      [0, 0, 0.091],
      [-0.043, 0.06, 0.176],
      [-0.1, 0.095, 0.227],
    ],
    0.013,
  )
  for (let i = 0; i < 7; i++) {
    const a = (TAU * i) / 7
    ball(bloom, yellow, -0.1 + 0.038 * Math.cos(a), 0.095 + 0.038 * Math.sin(a), 0.227, 0.039)
  }
  ball(bloom, 0xffdf47, -0.1, 0.095, 0.245, 0.055)
  return bloom
}

function face(head, look) {
  ball(head, red, 0, 0, 0, 1.434, 1.266, 1.24)
  const eyes = []
  const visor = !look.glasses || look.glasses === 'none' ? sunglasses(head) : null
  const flower = !look.hats || look.hats === 'none' ? hibiscus(head) : null
  for (const s of sides) {
    const ear = group(head, s * 0.716, -0.053, -0.034)
    ear.rotation.y = s * 0.44
    ball(ear, red, 0, 0, 0, 0.554, 0.592, 0.266)
    ball(ear, 0x931c18, 0, 0, 0.081, 0.412, 0.44, 0.126)
    const lip = ring(ear, 0xea402d, 0, 0, 0.102, 0.204, 0.046)
    lip.rotation.x = 0
    lip.scale.y *= 1.08
    ball(ear, red, -s * 0.121, -0.027, 0.144, 0.138, 0.177, 0.089)
    const mask = ball(head, peach, s * 0.213, 0.036, 0.418, 0.712, 0.76, 0.48)
    mask.rotation.set(0, 0.395 * s, -0.126 * s)
    if (!visor) {
      const eye = group(head, s * 0.254, 0.061, 0.647)
      eye.rotation.y = s * 0.336
      eyes.push(eye)
      ball(eye, 0x261219, 0, 0, 0, 0.168, 0.217, 0.097)
      ball(eye, 0xffffff, -0.027, 0.04, 0.043, 0.051).finish = 'aether'
      ball(head, cocoa, s * 0.242, 0.243, 0.596, 0.184, 0.049, 0.044).rotation.set(
        -0.49,
        s * 0.36,
        s * 0.17,
        'YXZ',
      )
    }
  }
  ball(head, peach, 0, -0.222, 0.506, 1.011, 0.567, 0.518)
  ball(head, peach, 0, -0.063, 0.695, 0.25, 0.132, 0.127)
  for (const s of sides) {
    ball(head, cocoa, s * 0.063, -0.067, 0.753, 0.077, 0.032, 0.017).rotation.z = s * 0.42
  }
  const smile = []
  for (let i = -5; i <= 5; i++) {
    const x = i / 5,
      y = -0.256 + 0.066 * x * x + 0.013 * x ** 6
    const z = 0.506 + 0.259 * Math.sqrt(1 - ((x * 0.368) / 0.5055) ** 2 - ((y + 0.222) / 0.2835) ** 2)
    smile.push([x * 0.368, y, z])
  }
  line(head, cocoa, smile, 0.01)
  for (const s of sides) ball(head, cocoa, s * 0.368, -0.176, 0.679, 0.026, 0.036, 0.024)
  return { eyes, visor, flower }
}

function outfit(body) {
  ball(body, rib, 0, 0.638, 0, 0.978, 0.657, 0.83)
  lathe(body, fleece, 0, 0, 0, [
    [0, 0.537],
    [0.44, 0.548],
    [0.515, 0.611],
    [0.553, 0.738],
    [0.541, 1.038],
    [0.493, 1.208],
    [0.39, 1.298],
    [0, 1.31],
  ]).scale.z = 0.856
  cyl(body, rib, 0, 0.574, 0, 0.493, 0.093, 1.034).scale.z = 0.856
  ball(body, red, 0, 1.355, 0, 0.64, 0.428, 0.612)
  ball(body, fleece, 0, 1.307, -0.21, 1.14, 0.472, 0.76)
  const hood = ring(body, 0x38313d, 0, 1.277, -0.044, 0.465, 0.106)
  hood.rotation.x += 0.279
  box(body, 0x342c39, 0, 0.735, 0.447, 0.57, 0.227, 0.069, 0.049)
  for (const s of sides) {
    const edge = ball(body, 0x39303e, 0.223 * s, 1.217, 0.34, 0.589, 0.185, 0.204)
    edge.rotation.set(0, 0.52 * s, 0.441 * s, 'YXZ')
    ball(body, 0x958276, s * 0.133, 1.193, 0.446, 0.063)
    line(
      body,
      0x534756,
      [
        [s * 0.133, 1.195, 0.454],
        [s * 0.137, 1.059, 0.469],
        [s * 0.153, 0.937 + 0.031 * s, 0.471],
      ],
      0.017,
    )
    cyl(body, 0xe4b55c, s * 0.153, 0.937 + 0.031 * s, 0.471, 0.02, 0.057)
  }
}

function sleeve(body, s) {
  const shoulder = group(body, s * 0.49, 1.165, 0.049)
  ball(shoulder, fleece, 0, -0.202, 0, 0.409, 0.741, 0.415)
  const elbow = group(shoulder, 0, -0.466, 0)
  ball(elbow, fleece, 0, -0.201, 0, 0.363, 0.763, 0.366)
  cyl(elbow, rib, 0, -0.488, 0, 0.147, 0.124, 1.07)
  const hand = group(elbow, 0, -0.631, 0)
  ball(hand, peach, 0, 0, 0, 0.295, 0.299, 0.296)
  ball(hand, peach, -s * 0.107, 0.027, 0.1, 0.129, 0.164, 0.132)
  // One sleeve rests above the other. Aim both forearms across the
  // chest in body space, then express the bend in shoulder space.
  const down = new Vector3(0, -1, 0)
  const tuck = new Quaternion().setFromUnitVectors(
    down,
    new Vector3(-0.15 * s, -0.246 + 0.125 * s, 0.41).normalize(),
  )
  const across = new Vector3(-0.623 * s, 0.05, 0.125 - 0.027 * s).normalize()
  const folded = new Quaternion().setFromUnitVectors(down, across.applyQuaternion(tuck.clone().invert()))
  return { shoulder, elbow, hand, tuck, folded }
}

function curledTail(body) {
  const tail = group(body, -0.293, 0.563, -0.22)
  line(
    tail,
    red,
    [
      [0, 0, 0],
      [-0.18, -0.1, -0.21],
      [-0.54, -0.135, -0.497],
      [-0.824, -0.023, -0.552],
      [-0.932, 0.221, -0.547],
      [-0.836, 0.434, -0.55],
      [-0.627, 0.464, -0.538],
      [-0.511, 0.309, -0.512],
      [-0.571, 0.191, -0.49],
    ],
    0.086,
  )
  ball(tail, red, -0.596, 0.168, -0.49, 0.203)
  return tail
}

function fruit(body) {
  const banana = group(body)
  line(
    banana,
    yellow,
    [
      [-0.255, 0.101, 0],
      [-0.163, -0.035, 0],
      [0, -0.089, 0],
      [0.162, -0.046, 0],
      [0.237, 0.071, 0],
    ],
    0.086,
  )
  ball(banana, yellow, -0.255, 0.101, 0, 0.176)
  ball(banana, cocoa, -0.296, 0.174, 0, 0.079)
  ball(banana, yellow, 0.237, 0.071, 0, 0.176)
  cyl(banana, 0xffd833, 0.253, 0.148, 0, 0.063, 0.147, 0.71).rotation.z = -0.15
  cyl(banana, cocoa, 0.264, 0.223, 0, 0.05, 0.041).rotation.z = -0.15
  return banana
}

export function smb(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.26, 1.438, 0.014, 0.5)
  outfit(body)
  const head = group(body, 0, 1.948, 0.046)
  const { eyes, visor, flower } = face(head, look)
  const tail = curledTail(body)
  const banana = fruit(body)
  const arms = sides.map((s) => sleeve(body, s))
  const feet = sides.map((s) => {
    const hip = group(root, s * 0.222, 0.539, 0)
    const leg = ball(hip, rib, 0, -0.176, 0, 0.32, 0.478, 0.32)
    ball(hip, rib, 0, -0.021, 0, 0.394, 0.407, 0.405)
    const foot = group(hip)
    box(foot, 0xffefcf, 0, -0.09, 0.063, 0.39, 0.104, 0.545, 0.05)
    box(foot, red, 0, 0, 0.058, 0.392, 0.214, 0.547, 0.1)
    for (const z of [0.147, 0.213]) box(foot, 0xffefcf, 0, 0.106, z, 0.174, 0.027, 0.036)
    return { hip, leg, foot }
  })
  const harness = group(body, 0, 1.075, -0.706)
  harness.scale.setScalar(0.9)
  const rack = group(body, 0, 1.589, -0.953)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'banana-scout')
  const gesture = harvestGesture({ lift: 0.19, hold: 0.51 })
  return {
    base,
    root,
    arms,
    feet,
    harness,
    rack,
    visor,
    flower,
    banana,
    tail,
    collect: gesture.collect,
    animate(t, phase, motion, jump, turn) {
      const toss = gesture.amount(t)
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const rise = jump + 0.091 * pass ** 2 + 0.021 * Math.sin(t * 3.1)
      const roll = 0.097 * pass - 0.108 * turn + 0.023 * Math.sin(t * 2.2)
      const lean = 0.139 * motion - 0.04 * toss
      body.position.set(0.661 * roll, rise, -0.6 * lean)
      body.rotation.set(lean, -0.128 * step, roll, 'YXZ')
      head.rotation.set(
        -0.316 - 0.13 * motion - 0.056 * toss,
        0.102 * Math.sin(1.91 * t) + 0.183 * turn + 0.22 * toss,
        -0.54 * roll - 0.095 * toss,
        'YXZ',
      )
      tail.rotation.set(0.078 * Math.sin(t * 3.7), 0.076 * step, 0.079 * pass - 0.126 * toss)
      for (const eye of eyes) eye.scale.y = 1 - 0.937 * Math.max(0, Math.sin(t * 2.53)) ** 340
      // Unfold the sleeves together before presenting the banana.
      const fold = (1 - MathUtils.smoothstep(motion + 3 * jump, 0, 0.98)) * (1 - toss)
      for (const [i, s] of sides.entries()) {
        const offer = i === 1 ? toss : 0
        const { shoulder, elbow, tuck, folded } = arms[i]
        shoulder.rotation.set(
          MathUtils.lerp(s * 0.695 * step - 0.012, -0.67, offer),
          0,
          s * MathUtils.lerp(0.292 + 0.12 * motion + 2.34 * jump, 1.235, offer),
          'ZXY',
        )
        shoulder.quaternion.slerp(tuck, fold)
        elbow.rotation.set(-0.49 + 0.63 * offer - 0.89 * fold * (1 - fold), 0, s * 0.66 * offer)
        elbow.quaternion.slerp(folded, fold)
        const { hip, foot, leg } = feet[i]
        hip.position.y = 0.539 + rise
        const lift = Math.max(0, s * pass)
        const height = hip.position.y - (0.142 + jump + 0.291 * lift)
        const reach = s * (0.064 * (1 - motion) + 0.415 * step)
        const stride = Math.atan2(reach, height)
        hip.rotation.x = -stride
        foot.position.y = -Math.hypot(reach, height)
        leg.position.y = foot.position.y * 0.5
        leg.scale.y = 0.138 - foot.position.y
        foot.rotation.set(stride - 0.61 * lift * s * step, s * 0.138, 0)
      }
      // A single arc follows the first pickup, even if later ones extend the pose.
      const flight = MathUtils.clamp((gesture.elapsed(t) - 0.141) / 0.37, 0, 1)
      const arc = 4 * flight * (1 - flight)
      const { shoulder, elbow, hand } = arms[1]
      banana.position
        .copy(hand.position)
        .applyQuaternion(elbow.quaternion)
        .add(elbow.position)
        .applyQuaternion(shoulder.quaternion)
        .add(shoulder.position)
      banana.position.x += 0.087 * arc
      banana.position.y += 0.352 * toss + 0.616 * arc
      banana.rotation.set(-0.3, 0, -0.35 + 0.68 * flight)
      banana.scale.setScalar(Math.max(0.001, toss))
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
