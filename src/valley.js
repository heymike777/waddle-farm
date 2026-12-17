import * as T from 'three'
import { ball, box, cyl, group, lathe, line, part, ring, shade, PI } from './toys.js'
import { accessory, dress } from './accessories.js'

const sides = [-1, 1]
const ink = 0x1d1924,
  gold = 0xffb42e,
  ivory = 0xfff8ec,
  silver = 0xd2d8e1
export const valley = {
  stitches: {
    name: 'Stitches',
    skin: 0x669e83,
    cloth: 0xf9cb38,
    trim: 0x914bc2,
    bill: 0xb8773f,
    leg: 0xb47245,
  },
  oracle: { name: 'Oracle', skin: 0x2857b3, cloth: 0x2857b3, trim: 0xe32b32, bill: 0xf6a524, leg: gold },
  sol: { name: 'Sol', skin: 0xfff8e9, cloth: 0x434579, trim: 0xed7851, bill: gold, leg: 0xf39b38 },
  blaze: { name: 'Blaze', skin: 0x292731, cloth: 0xd92d1d, trim: 0x292832, bill: gold, leg: 0xce231a },
}

// Sculpt the bill as three nested curved shells. The two corners turn
// down at the front and curl back up where they meet the cheeks.
function beak(head, color) {
  function shell(c, y, z, width, height, depth, bend) {
    const geometry = new T.SphereGeometry(1, 36, 22)
    const v = geometry.attributes.position
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        f = v.getZ(i),
        h = v.getY(i),
        k = x * x
      v.setXYZ(
        i,
        width * x,
        height * h + bend * (1 - 4 * k + 3.26 * k * k) + 0.044 * k,
        depth * f - 0.181 * k,
      )
    }
    geometry.computeVertexNormals()
    part(head, geometry, c, 0, y, z)
  }
  shell(color, -0.331, 0.474, 0.421, 0.089, 0.148, 0.073)
  shell(0x482016, -0.284, 0.502, 0.408, 0.063, 0.151, 0.093)
  shell(color, -0.216, 0.499, 0.459, 0.094, 0.2, 0.107)
  ball(head, color, 0, -0.107, 0.488, 0.182, 0.332, 0.171)
}

function sleepyEye(head, s, id, skin) {
  const mystic = id === 'oracle'
  const eye = group(head, s * 0.229, 0.031, 0.439)
  eye.rotation.set(-0.04, s * 0.431, s * (id === 'stitches' ? -0.084 : 0.045), 'YXZ')
  const ballGroup = group(eye)
  ball(ballGroup, new T.Color(skin).multiplyScalar(0.46), 0, -0.006, -0.003, 0.338, 0.316, 0.14)
  const white = ball(
    ballGroup,
    mystic ? 0x75edff : id === 'stitches' ? 0xe2d982 : ivory,
    0,
    0,
    0.009,
    0.325,
    0.302,
    0.141,
  )
  if (mystic) white.finish = 'aether'
  else {
    ball(ballGroup, id === 'stitches' ? 0x584b22 : ink, -0.02 * s, 0.009, 0.076, 0.099, 0.134, 0.037)
    ball(ballGroup, ivory, -0.02 * s - 0.016, 0.005, 0.096, 0.018)
  }
  const lid = part(
    eye,
    new T.SphereGeometry(1, 24, 12, 0, 2 * PI, 0, PI / 2),
    skin,
    0,
    0,
    -0.001,
    0.187,
    0.178,
    0.105,
  )
  // Soft ridge at the edge of each heavy eyelid.
  const edge = group(eye)
  ball(edge, new T.Color(skin).multiplyScalar(0.62), 0, 0, 0.075, 0.335, 0.021, 0.047)
  return (blink) => {
    const angle = (mystic ? -0.11 : 0.14) + 0.82 * blink
    lid.rotation.x = angle
    edge.rotation.x = angle
    ballGroup.scale.y = 1 - 0.97 * blink
  }
}

function stitches(head, skin) {
  const seam = group(head, 0, 0.246, 0)
  seam.rotation.z = -0.106
  const path = []
  for (let i = 0; i <= 30; i++) {
    const a = (2 * PI * i) / 30
    const radius = 0.553 * Math.sqrt(1 - (0.246 - 0.057 * Math.sin(a)) ** 2 / 0.548 ** 2)
    const pos = [radius * Math.sin(a), 0, radius * 0.924 * Math.cos(a)]
    path.push(pos)
    if (i % 2 === 0 && i !== 30) {
      const staple = group(seam, ...pos)
      staple.rotation.set(-0.47, a, 0.058, 'YXZ')
      box(staple, ink, 0, 0, 0.002, 0.058, 0.133, 0.029, 0.01)
      box(staple, silver, 0, 0, 0.019, 0.04, 0.113, 0.025, 0.007).finish = 'gloss'
    }
  }
  line(seam, 0x263e39, path, 0.012)
  for (const s of sides) ball(head, skin, 0.49 * s, -0.202, 0, 0.077, 0.098, 0.091)
}

function cap(head, backward) {
  const hat = group(head, 0, backward ? 0.218 : 0.263, -0.024)
  hat.rotation.x = backward ? 0.048 : -0.227
  const red = backward ? 0xef4022 : 0xe46947
  lathe(hat, red, 0, 0, 0, [
    [0, 0],
    [0.536, 0],
    [0.536, 0.043],
    [0.499, 0.145],
    [0.423, 0.236],
    [0.279, 0.313],
    [0.138, 0.349],
    [0, 0.36],
  ])
  ring(hat, red, 0, 0.012, 0, 0.527, 0.021)
  const peak = ball(hat, red, 0, 0.01, backward ? -0.448 : 0.462, 0.949, 0.095, 0.861)
  peak.rotation.x = backward ? 0.05 : -0.224
  ball(hat, red, 0, 0.37, 0, 0.108, 0.056, 0.108)
  for (const s of sides) {
    line(
      hat,
      backward ? 0xff6543 : 0xff9975,
      [
        [s * 0.34, 0.02, 0.425],
        [s * 0.31, 0.148, 0.397],
        [s * 0.23, 0.26, 0.326],
        [s * 0.105, 0.341, 0.166],
        [0, 0.365, 0],
      ],
      0.009,
    )
  }
  if (backward) {
    ball(hat, ink, 0, 0.103, 0.478, 0.34, 0.204, 0.088)
    box(hat, red, 0, 0.047, 0.528, 0.367, 0.068, 0.037, 0.014)
  }
}

function crest(head, skin, id) {
  const capped = id === 'blaze' || id === 'sol'
  const tuft = group(head, 0, id === 'sol' ? 0.236 : capped ? 0.308 : 0.477, capped ? 0.502 : 0)
  if (capped) tuft.scale.setScalar(0.674)
  for (let i = 0; i < 3; i++) {
    const plume = ball(
      tuft,
      skin,
      0.038 * i,
      0.156 - i * 0.071,
      0.015 + i * 0.073,
      0.103,
      0.115,
      0.314 - i * 0.038,
    )
    plume.rotation.set(id === 'oracle' ? -0.993 : -0.653, -0.32 + i * 0.172, 0.12)
  }
  return tuft
}

function face(head, id, look) {
  const { skin, bill } = valley[id]
  const skull = ball(head, skin, 0, 0, 0, 1.103, 1.098, 1.016)
  if (id === 'oracle') skull.scale.y = 1.124
  beak(head, bill)
  const eyes = sides.map((s) => sleepyEye(head, s, id, skin))
  if (id === 'stitches') stitches(head, skin)
  if (id === 'oracle') {
    const third = group(head, 0, 0.317, 0.41)
    third.rotation.x = -0.57
    ball(third, 0x16387e, 0, 0, 0, 0.326, 0.219, 0.091)
    ball(third, 0x75edff, 0, -0.004, 0.016, 0.298, 0.186, 0.087).finish = 'aether'
  }
  let tuft
  if (!look.hats || look.hats === 'none') {
    if (id === 'sol' || id === 'blaze') cap(head, id === 'blaze')
    tuft = crest(head, skin, id)
  }
  return (t, motion, phase) => {
    const blink = Math.max(0, Math.cos(t * 1.83 + 2.16)) ** 175
    for (const eye of eyes) eye(blink)
    if (tuft) tuft.rotation.x = 0.064 * Math.sin(t * 3) + 0.19 * motion * Math.sin(phase * 2)
  }
}

function jacket(body, id) {
  const { skin, cloth } = valley[id]
  const zombie = id === 'stitches',
    mystic = id === 'oracle'
  cyl(body, skin, 0, 1.573, 0, 0.117, 0.426)
  ball(body, id === 'blaze' ? cloth : skin, 0, 0.919, 0, 0.604, 0.573, 0.549)
  const torso = lathe(body, cloth, 0, 0, 0, [
    [0, 0.735],
    [0.218, 0.741],
    [0.303, 0.789],
    [0.346, 0.884],
    [0.35, 0.973],
    [0.326, 1.088],
    [0.278, 1.188],
    [0.272, 1.297],
    [0.335, 1.411],
    [0.288, 1.457],
    [0.161, 1.493],
    [0, 1.505],
  ])
  torso.scale.z = 0.929
  if (mystic) {
    cyl(body, gold, 0, 1.533, 0, 0.161, 0.042)
    const beads = group(body, 0, 1.431, 0.142)
    beads.rotation.x = 0.377
    ring(beads, gold, 0, 0.038, 0, 0.194, 0.022)
    for (let i = -4; i <= 4; i++)
      ball(beads, 0x542a22, 0.16 * Math.sin(i * 0.428), 0.079, 0.163 * Math.cos(i * 0.428), 0.082)
  } else if (id === 'sol') {
    const hood = ball(body, cloth, 0, 1.418, -0.143, 0.73, 0.302, 0.535)
    hood.finish = 'denim'
    ring(body, cloth, 0, 0.815, 0, 0.302, 0.052).scale.y = 0.295
    for (const s of sides) {
      line(
        body,
        0xdedff6,
        [
          [s * 0.161, 1.459, 0.157],
          [s * 0.124, 1.411, 0.297],
          [s * 0.113, 1.299, 0.274],
          [s * 0.106, 1.18, 0.275],
        ],
        0.013,
      )
    }
    for (const i of [-1, 0, 1]) {
      const logo = box(
        body,
        [0xaa75ff, 0x80e0f6, 0x44fbc9][i + 1],
        0,
        1.093 + i * 0.049,
        0.318 - i * 0.016,
        0.189,
        0.035,
        0.02,
        0.007,
      )
      logo.shape = logo.shape.clone()
      logo.shape.applyMatrix4(new T.Matrix4().makeShear(0, 0, i === 0 ? -0.544 : 0.544, 0, 0, 0))
    }
  } else {
    cyl(body, ink, 0, 1.516, 0, 0.164, 0.099)
    for (const s of sides) box(body, silver, s * 0.135, 1.515, 0.113, 0.058, 0.066, 0.059, 0.009)
    if (zombie) {
      line(
        body,
        skin,
        [
          [0, 1.469, 0.172],
          [0, 1.403, 0.242],
          [0, 1.294, 0.211],
          [0, 1.188, 0.207],
          [0, 1.085, 0.25],
          [0, 0.961, 0.27],
          [0, 0.859, 0.256],
          [0, 0.786, 0.222],
        ],
        0.085,
      )
      for (const s of sides) {
        line(
          body,
          0xd0911c,
          [
            [s * 0.083, 1.443, 0.279],
            [s * 0.072, 1.373, 0.298],
            [s * 0.066, 1.179, 0.26],
            [s * 0.073, 1.059, 0.308],
            [s * 0.085, 0.921, 0.318],
            [s * 0.116, 0.835, 0.293],
          ],
          0.016,
        )
      }
      ring(body, 0x433745, 0, 0.813, 0, 0.298, 0.041)
    } else {
      line(
        body,
        silver,
        [
          [0, 1.495, 0.167],
          [0, 1.455, 0.275],
          [0, 1.411, 0.323],
          [0, 1.301, 0.266],
          [0, 1.205, 0.27],
          [0, 1.088, 0.313],
          [0, 0.983, 0.336],
          [0, 0.879, 0.329],
          [0, 0.805, 0.303],
          [0, 0.758, 0.249],
        ],
        0.024,
      )
      cyl(body, 0xa91b1b, 0, 1.019, 0, 0.346, 0.066)
    }
  }
}

function arm(body, s, id, lower) {
  const { cloth, skin } = valley[id]
  const mystic = id === 'oracle'
  const zombie = id === 'stitches'
  const shoulder = group(body, 0.274 * s, lower ? 1.175 : 1.393, 0)
  const width = mystic ? 0.152 : 0.217
  ball(shoulder, cloth, 0, -0.142, 0, width, 0.466, width)
  const elbow = group(shoulder, 0, -0.318, 0)
  ball(elbow, zombie ? skin : cloth, 0, -0.131, 0, width * 0.91, 0.392, width * 0.91)
  const wrist = group(elbow, 0, -0.273, 0)
  cyl(wrist, mystic ? gold : cloth, 0, 0.024, 0, width * 0.506, 0.074)
  if (mystic) {
    for (const k of sides) ring(wrist, k > 0 ? ink : gold, 0, 0.026 + k * 0.039, 0, 0.083, 0.012)
  }
  const hand = group(wrist, 0, -0.086, 0)
  ball(hand, skin, 0, 0, 0, 0.19, 0.209, 0.154)
  ball(hand, skin, -s * 0.079, -0.014, 0.054, 0.084, 0.144, 0.082).rotation.z = -s * 0.383
  const open = id !== 'blaze' && (id !== 'sol' || s === 1)
  for (let i = -1; i <= 1; i++) {
    const digit = ball(
      hand,
      skin,
      i * 0.064,
      open ? -0.106 : -0.067,
      0.017,
      0.065,
      open ? 0.187 - 0.036 * Math.abs(i) : 0.092,
      0.078,
    )
    digit.rotation.z = i * (open ? 0.34 : 0.062)
    digit.rotation.x = zombie ? -0.427 : 0
  }
  return { shoulder, elbow, hand, s, lower }
}

function poseArm(arm, id, t, phase, motion, jump) {
  const { shoulder, elbow, hand, s, lower } = arm
  const breath = 0.043 * Math.sin(t * 2.9)
  const swing = s * Math.sin(phase + (lower ? PI : 0))
  const mystic = id === 'oracle',
    zombie = id === 'stitches',
    wave = id === 'sol' && s > 0
  const rest = mystic ? (lower ? 0.946 : 1.38) : wave ? 1.03 : zombie ? 0.287 : 1.021
  const bend = mystic ? 0.501 : wave ? 1.18 : zombie ? -0.107 : -1.406
  const stride = mystic ? 0.767 : 0.377
  shoulder.rotation.set(
    (zombie ? -0.991 : -0.084) * (1 - motion) + 0.408 * swing * motion,
    0,
    s * (rest + (stride - rest) * motion + breath + jump * 2.31),
    'ZXY',
  )
  elbow.rotation.set(
    (zombie ? -0.594 : -0.161) * (1 - motion) - 0.941 * motion,
    0,
    s * (bend * (1 - motion) + motion * (mystic ? 0.165 : -0.191)),
  )
  hand.rotation.set(
    zombie ? 0.987 : 0,
    0,
    s * (wave ? 0.279 + 0.241 * Math.sin(t * 4.5) : mystic ? 0.24 : -0.315) * (1 - motion),
  )
}

function sneaker(foot, id) {
  const { trim } = valley[id]
  const zombie = id === 'stitches',
    sol = id === 'sol',
    mystic = id === 'oracle'
  const color = zombie ? 0xffdc29 : sol ? trim : mystic ? 0xd92e35 : 0x292831
  const accent = zombie ? trim : sol ? ivory : 0x171820
  // Rounded rubber sole and a continuous toe box, with the laces on a sloped tongue.
  const shape = new T.SphereGeometry(1, 28, 18)
  const v = shape.attributes.position
  const rounded = (x) => Math.sign(x) * Math.abs(x) ** 0.592
  for (let i = 0; i < v.count; i++) v.setXYZ(i, rounded(v.getX(i)), rounded(v.getY(i)), rounded(v.getZ(i)))
  shape.computeVertexNormals()
  part(foot, shape, ivory, 0, -0.081, 0.077, 0.198, 0.049, 0.336)
  part(foot, shape, accent, 0, -0.003, 0.077, 0.19, 0.073, 0.326)
  part(foot, shape, color, 0, 0.043, 0.053, 0.181, 0.076, 0.294)
  ball(foot, color, 0, 0.094, -0.046, 0.36, 0.244, 0.403)
  ring(foot, accent, 0, 0.173, -0.042, 0.144, 0.034)
  const tongue = group(foot, 0, 0.136, 0.181)
  tongue.rotation.x = -0.775
  box(tongue, accent, 0, 0, 0, 0.202, 0.331, 0.077, 0.035)
  box(tongue, ivory, 0, 0.102, 0.049, 0.08, 0.063, 0.021, 0.009)
  for (let i = 0; i < 3; i++)
    box(tongue, zombie ? ink : silver, 0, 0.018 - i * 0.052, 0.045, 0.244, 0.034, 0.044, 0.017)
}

function leg(root, s, id) {
  const { leg, cloth, skin } = valley[id]
  const hip = group(root, s * 0.191, 0.807, 0)
  const shin = group(hip)
  const red = id === 'blaze'
  cyl(shin, leg, 0, -0.559, 0, red ? 0.129 : 0.076, 0.865)
  ball(shin, red ? cloth : skin, 0, -0.097, 0, 0.309, 0.653, 0.319)
  if (red) {
    for (const y of [-0.372, -0.69]) ball(shin, cloth, 0, y, 0, 0.293, 0.277, 0.295).rotation.z = s * 0.102
  } else {
    for (let i = -1; i <= 1; i++)
      ball(shin, skin, i * 0.078, -0.294, 0.047, 0.102, 0.315 - 0.08 * Math.abs(i), 0.176)
  }
  if (id === 'stitches' && s > 0) {
    ring(shin, ink, 0, -0.558, 0, 0.078, 0.008)
    for (let i = -1; i <= 1; i++)
      box(shin, silver, 0.078 * Math.sin(i), -0.558, 0.078 * Math.cos(i), 0.024, 0.071, 0.025)
  }
  const foot = group(hip)
  sneaker(foot, id)
  return { hip, shin, foot }
}

export function valleyDuck(parent, id, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.185, 1.492, 0.016, 0.59)
  jacket(body, id)
  const head = group(body, 0, 2.106, 0.054)
  const expression = face(head, id, look)
  const wear = dress(root, head, look, 'valley')
  const arms = sides.map((s) => arm(body, s, id, false))
  if (id === 'oracle') for (const s of sides) arms.push(arm(body, s, id, true))
  const feet = sides.map((s) => leg(root, s, id))
  const harness = group(body, 0, 1.11, -0.581)
  harness.scale.set(0.847, 0.91, 0.93)
  if (look.backpacks !== 'none')
    box(harness, look.backpacks === 'exchange' ? 0x211c23 : 0x543322, 0, 0, 0.288, 0.548, 0.469, 0.223, 0.054)
  const animatePack = accessory(harness, look.backpacks)
  const rack = group(body, 0, 1.668, -0.846)
  return {
    base,
    root,
    feet,
    rack,
    harness,
    arms,
    animate(t, phase, motion, jump, turn) {
      const pass = Math.cos(phase),
        step = Math.sin(phase),
        breath = Math.sin(t * 2.9)
      const bounce = 0.086 * motion * pass ** 2
      const rise = jump + bounce + 0.012 * breath
      const roll = 0.017 * Math.sin(t * 2) + 0.052 * motion * pass - 0.111 * turn
      const pitch = 0.079 * motion + 0.009 * breath
      body.rotation.set(pitch, -motion * 0.069 * step, roll, 'YXZ')
      body.position.set(0.66 * roll, rise, -pitch * 0.66)
      head.rotation.set(
        -0.476 - 0.058 * motion + 0.016 * breath,
        0.091 * Math.sin(t * 1.36) + 0.18 * turn,
        (id === 'stitches' ? -0.136 : 0.012) - 0.46 * roll,
        'YXZ',
      )
      expression(t, motion, phase)
      wear(t, phase, motion)
      animatePack?.(t)
      for (const a of arms) poseArm(a, id, t, phase, motion, jump)
      for (const [i, s] of sides.entries()) {
        const { hip, shin, foot } = feet[i]
        const lift = Math.max(0, s * pass) * motion
        const reach = s * (0.102 + motion * (0.459 * step - 0.102))
        const length = 0.807 + rise - (0.13 + jump + 0.266 * lift)
        const stride = Math.atan2(reach, length)
        hip.position.set(s * (0.215 + motion * 0.025 * lift), 0.807 + rise, 0)
        hip.rotation.x = -stride
        shin.scale.y = Math.hypot(reach, length)
        foot.position.y = -shin.scale.y
        foot.rotation.set(stride - 0.646 * lift * step * s, s * 0.177, 0)
      }
    },
  }
}
