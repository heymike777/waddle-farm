import { CylinderGeometry, MathUtils, Path, PlaneGeometry, Shape, ShapeGeometry, Vector2 } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, box, cyl, geometry, group, lathe, line, part, ring, shade, TAU } from './toys.js'

const sides = [-1, 1]
const fur = 0xac5527
const palm = 0xc36a31
const muzzle = 0xffc88c
const ink = 0x321c1b
const jersey = 0x3caa75
const mint = 0x97eab2
const ivory = 0xfff9df

// Tall block letters, drawn as solid geometry so the mark also works offline.
function wordmark() {
  const polygon = (x, points) => points.map(([u, v]) => new Vector2(x + u - 148, v - 50))
  const o = new Shape()
  o.moveTo(-148, -24)
    .quadraticCurveTo(-148, -50, -116, -50)
    .quadraticCurveTo(-84, -50, -84, -24)
    .lineTo(-84, 24)
    .quadraticCurveTo(-84, 50, -116, 50)
    .quadraticCurveTo(-148, 50, -148, 24)
  const hole = new Path()
  hole
    .moveTo(-127, -23)
    .quadraticCurveTo(-127, -33, -116, -33)
    .quadraticCurveTo(-105, -33, -105, -23)
    .lineTo(-105, 23)
    .quadraticCurveTo(-105, 33, -116, 33)
    .quadraticCurveTo(-127, 33, -127, 23)
  o.holes.push(hole)
  const k = new Shape(
    polygon(74, [
      [0, 0],
      [21, 0],
      [21, 33],
      [27, 43],
      [46, 0],
      [69, 0],
      [41, 61],
      [65, 100],
      [42, 100],
      [21, 63],
      [21, 100],
      [0, 100],
    ]),
  )
  const a = new Shape(
    polygon(149, [
      [0, 0],
      [21, 0],
      [24, 20],
      [45, 20],
      [48, 0],
      [70, 0],
      [51, 100],
      [19, 100],
    ]),
  )
  a.holes.push(
    new Path(
      polygon(149, [
        [26, 37],
        [35, 80],
        [42, 37],
      ]),
    ),
  )
  const y = new Shape(
    polygon(220, [
      [0, 100],
      [23, 100],
      [38, 58],
      [53, 100],
      [76, 100],
      [49, 35],
      [49, 0],
      [27, 0],
      [27, 35],
    ]),
  )
  return new ShapeGeometry([o, k, a, y], 5)
}

function print(parent, onCap) {
  const stamp = group(parent, 0, onCap ? 0.202 : 0.893, onCap ? 0.656 : 0.443)
  stamp.rotation.x = onCap ? -0.246 : 0
  // Follow the curvature of the cap and chest, including the edges of the patch.
  function bend(mesh, w, h) {
    const v = mesh.attributes.position
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i) * w,
        y = v.getY(i) * h
      v.setXYZ(i, x, y, -0.79 * x * x)
    }
    mesh.computeVertexNormals()
    return mesh
  }
  if (onCap) {
    const patch = geometry('okayPatch', () => bend(new PlaneGeometry(1, 1, 24, 1), 0.738, 0.301))
    part(stamp, patch, 0x16352b, 0, 0, 0)
    part(stamp, patch, 0x009d60, 0, 0, 0.008, 0.949, 0.879, 0.91)
  }
  const letters = geometry(onCap ? 'okayCapType' : 'okayTankType', () =>
    bend(wordmark(), (onCap ? 0.615 : 0.742) / 296, (onCap ? 0.209 : 0.269) / 100),
  )
  part(stamp, letters, 0x114736, 0.007, -0.012, 0.018)
  part(stamp, letters, ivory, 0, 0, 0.026).finish = 'aether'
}

// Sculpt a low, curved peak with a separate dark underside.
function peak() {
  const mesh = new CylinderGeometry(1, 1, 1, 64)
  const v = mesh.attributes.position
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i) * 0.704,
      z = v.getZ(i) * 0.456
    v.setXYZ(i, x, 0.052 * v.getY(i) - 0.201 * x * x - 0.045 * z, z)
  }
  mesh.computeVertexNormals()
  return mesh
}

function baseballCap(head) {
  const cap = group(head, 0, 0.243, -0.017)
  const khaki = 0xb08a6d,
    seam = 0x735243
  const profile = [
    [0, 0],
    [0.65, 0],
    [0.678, 0.026],
    [0.672, 0.161],
    [0.644, 0.267],
    [0.581, 0.369],
    [0.465, 0.465],
    [0.307, 0.535],
    [0.14, 0.569],
    [0, 0.575],
  ]
  lathe(cap, khaki, 0, 0, 0, profile).scale.z = 0.929
  ring(cap, seam, 0, 0.019, 0, 0.668, 0.013).scale.y *= 0.929
  const bill = geometry('okayBrim', peak)
  part(cap, bill, 0x624044, 0, -0.002, 0.553)
  part(cap, bill, 0x946951, 0, 0.022, 0.554)
  for (let i = 0; i < 6; i++) {
    const angle = ((i + 0.5) * TAU) / 6
    const points = profile.slice(2).map(([r, h]) => [r * Math.sin(angle), h, r * 0.929 * Math.cos(angle)])
    line(cap, seam, points, 0.007)
    ball(cap, seam, 0.521 * Math.sin(angle), 0.426, 0.486 * Math.cos(angle), 0.044)
  }
  ball(cap, seam, 0, 0.578, 0, 0.138, 0.077, 0.138)
  print(cap, true)
  return cap
}

function portrait(head, bare) {
  lathe(head, fur, 0, 0, 0, [
    [0, -0.653],
    [0.192, -0.621],
    [0.361, -0.552],
    [0.512, -0.442],
    [0.608, -0.312],
    [0.665, -0.149],
    [0.669, 0.004],
    [0.641, 0.21],
    [0.607, 0.347],
    [0.514, 0.466],
    [0.375, 0.563],
    [0.172, 0.607],
    [0, 0.617],
  ]).scale.z = 0.907
  const eyes = sides.map((s) => {
    if (!bare) {
      const ear = group(head, s * 0.541, 0.276, -0.069)
      ball(ear, fur, 0, 0, 0, 0.327, 0.333, 0.189)
      ball(ear, 0x773620, 0, 0, 0.057, 0.201, 0.195, 0.107)
    }
    for (let j = 0; j < 2; j++) {
      const tuft = lathe(head, fur, s * (0.596 - 0.045 * j), -0.192 - 0.131 * j, -0.006, [
        [0, -0.185],
        [0.04, -0.109],
        [0.096, 0.015],
        [0.086, 0.101],
        [0, 0.148],
      ])
      tuft.rotation.z = s * (0.455 - 0.204 * j)
      tuft.scale.z = 1.99
    }
    const eye = group(head, s * 0.242, 0.041, 0.559)
    eye.rotation.y = s * 0.383
    ball(eye, ink, 0, 0, 0, 0.244, 0.18, 0.059)
    ball(eye, 0xfffcf6, 0, -0.002, 0.008, 0.225, 0.158, 0.066)
    ball(eye, 0x241315, -s * 0.022, 0.008, 0.038, 0.108, 0.131, 0.041)
    ball(eye, 0xffffff, -s * 0.022 - 0.024, 0.033, 0.058, 0.024).finish = 'aether'
    const brow = group(head, s * 0.251, 0.163, 0.532)
    brow.rotation.set(-0.177, s * 0.404, 0, 'YXZ')
    line(
      brow,
      0x5c2a1c,
      [
        [-s * 0.112, -0.003, 0],
        [-s * 0.042, 0.025, 0.004],
        [s * 0.052, 0.023, 0],
        [s * 0.12, -0.013, -0.006],
      ],
      0.013,
    )
    return eye
  })
  // Continuous pear-shaped muzzle, narrowing at the bridge between the eyes.
  lathe(head, muzzle, 0, 0, 0.535, [
    [0, -0.556],
    [0.135, -0.539],
    [0.226, -0.5],
    [0.302, -0.429],
    [0.347, -0.341],
    [0.35, -0.275],
    [0.301, -0.195],
    [0.214, -0.077],
    [0.156, 0.043],
    [0.107, 0.102],
    [0.048, 0.135],
    [0, 0.141],
  ]).scale.z = 0.972
  const nose = lathe(head, 0x492c21, 0, -0.226, 0.856, [
    [0, -0.104],
    [0.063, -0.086],
    [0.139, -0.059],
    [0.171, -0.018],
    [0.169, 0.034],
    [0.125, 0.082],
    [0.065, 0.101],
    [0, 0.104],
  ])
  nose.scale.z = 0.594
  for (const s of sides)
    ball(head, 0x211218, s * 0.079, -0.242, 0.944, 0.092, 0.045, 0.019).rotation.set(
      0.13,
      s * 0.302,
      s * 0.43,
      'YXZ',
    )
  line(
    head,
    ink,
    [
      [0, -0.305, 0.877],
      [0, -0.362, 0.873],
    ],
    0.01,
  )
  line(
    head,
    ink,
    [
      [-0.258, -0.348, 0.766],
      [-0.174, -0.37, 0.815],
      [0, -0.361, 0.861],
      [0.146, -0.363, 0.833],
      [0.237, -0.331, 0.788],
      [0.274, -0.295, 0.752],
    ],
    0.012,
  )
  line(
    head,
    ink,
    [
      [0.247, -0.286, 0.785],
      [0.273, -0.293, 0.757],
      [0.292, -0.311, 0.73],
    ],
    0.01,
  )
  return eyes
}

function tank(body) {
  ball(body, 0x284539, 0, 0.567, 0, 1.016, 0.494, 0.811)
  lathe(body, jersey, 0, 0, 0, [
    [0, 0.517],
    [0.478, 0.521],
    [0.549, 0.572],
    [0.552, 0.661],
    [0.528, 0.833],
    [0.539, 1.061],
    [0.594, 1.268],
    [0.55, 1.364],
    [0.37, 1.43],
    [0, 1.452],
  ]).scale.z = 0.827
  ring(body, mint, 0, 0.578, 0, 0.537, 0.027).scale.y *= 0.827
  ball(body, fur, 0, 1.438, 0.136, 0.79, 0.547, 0.797)
  line(
    body,
    mint,
    [
      [-0.364, 1.409, 0.264],
      [-0.27, 1.298, 0.436],
      [0, 1.21, 0.485],
      [0.27, 1.298, 0.436],
      [0.364, 1.409, 0.264],
    ],
    0.041,
  )
  for (const s of sides) {
    line(
      body,
      mint,
      [
        [s * 0.436, 1.38, 0.246],
        [s * 0.41, 1.225, 0.342],
        [s * 0.414, 1.049, 0.284],
        [s * 0.478, 0.962, 0.193],
      ],
      0.028,
    )
  }
  const badge = group(body, 0.307, 1.153, 0.399)
  badge.rotation.set(-0.2, 0.5, 0.067, 'YXZ')
  ball(badge, ivory, 0, 0, 0, 0.159, 0.159, 0.035)
  ball(badge, fur, 0, 0, 0.014, 0.133, 0.133, 0.034)
  for (const s of sides) {
    ball(badge, fur, s * 0.05, 0.05, 0.022, 0.051)
    ball(badge, ink, s * 0.027, 0.016, 0.033, 0.015)
  }
  ball(badge, muzzle, 0, -0.02, 0.032, 0.079, 0.06, 0.022)
  ball(badge, ink, 0, -0.008, 0.045, 0.028, 0.018, 0.012)
  print(body, false)
}

function arm(body, s) {
  const shoulder = group(body, s * 0.514, 1.269, 0.072)
  ball(shoulder, fur, 0, -0.156, 0, 0.369, 0.628, 0.375)
  const elbow = group(shoulder, 0, -0.409, 0)
  ball(elbow, fur, 0, -0.122, 0, 0.324, 0.544, 0.339)
  ring(elbow, mint, 0, -0.293, 0, 0.127, 0.031)
  const hand = group(elbow, 0, -0.411, 0)
  hand.rotation.z = Math.PI
  ball(hand, fur, 0, 0, 0, 0.337, 0.352, 0.257)
  const thumb = ball(hand, fur, s * 0.119, 0.027, 0.082, 0.158, 0.199, 0.144)
  const sign = group(hand)
  if (s === -1) {
    // The thumb and index finger meet, with the other three fingers fanned out.
    ring(sign, palm, 0.12, 0.193, 0.048, 0.118, 0.048).rotation.x = 0
    for (const i of [0, 1, 2]) {
      const finger = group(sign, -0.017 - i * 0.058, 0.078 - i * 0.031, 0.006)
      finger.rotation.z = 0.072 + i * 0.327
      ball(finger, palm, 0, 0.181, 0, 0.104, 0.419 - i * 0.048, 0.103)
    }
  }
  return { shoulder, elbow, hand, thumb, sign }
}

export function okayBears(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.44, 1.57, 0.014, 0.53)
  tank(body)
  const head = group(body, 0, 2.034, 0.055)
  const cap = !look.hats || look.hats === 'none' ? baseballCap(head) : null
  const eyes = portrait(head, !!cap)
  const arms = sides.map((s) => arm(body, s))
  const feet = sides.map((s) => {
    const hip = group(root, s * 0.225, 0.578, 0)
    const leg = ball(hip, fur, 0, -0.21, 0, 0.312, 0.531, 0.331)
    cyl(hip, 0x284539, 0, -0.058, 0, 0.211, 0.186, 1.02)
    const foot = group(hip)
    box(foot, ivory, 0, -0.095, 0.058, 0.397, 0.114, 0.576, 0.057)
    box(foot, 0x25694b, 0, 0, 0.058, 0.391, 0.22, 0.567, 0.102)
    for (const z of [0.163, 0.232]) box(foot, ivory, 0, 0.11, z, 0.195, 0.028, 0.042)
    return { hip, foot, leg }
  })
  const harness = group(body, 0, 1.065, -0.762)
  harness.scale.setScalar(0.9)
  const rack = group(body, 0, 1.59, -0.982)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'honey-bear')
  const gesture = harvestGesture({ lift: 0.254, hold: 0.496 })
  return {
    base,
    root,
    arms,
    feet,
    harness,
    rack,
    cap,
    collect: gesture.collect,
    animate(t, phase, motion, jump, turn) {
      const greet = gesture.amount(t)
      const step = Math.sin(phase) * motion,
        pass = Math.cos(phase) * motion
      const rise = jump + 0.075 * pass ** 2 + 0.019 * Math.sin(3 * t)
      const roll = 0.067 * pass - 0.108 * turn + 0.02 * Math.sin(1.81 * t)
      const lean = 0.121 * motion - 0.035 * greet
      body.position.set(0.68 * roll, rise, -0.64 * lean)
      body.rotation.set(lean, -0.093 * step, roll, 'YXZ')
      head.rotation.set(
        -0.334 - 0.106 * motion + 0.058 * greet,
        0.071 * Math.sin(1.7 * t) + 0.137 * turn - 0.118 * greet,
        -0.48 * roll + 0.114 * greet,
        'YXZ',
      )
      if (cap) cap.rotation.x = -0.047 - 0.08 * greet
      const blink = 1 - 0.925 * Math.max(0, Math.sin(t * 2.35)) ** 360
      for (const eye of eyes) eye.scale.y = blink * (1 - 0.18 * greet)
      for (const [i, s] of sides.entries()) {
        const { shoulder, elbow, hand, sign, thumb } = arms[i]
        const up = i === 0 ? greet : 0
        shoulder.rotation.set(
          MathUtils.lerp(s * 0.649 * step - 0.012, -0.246, up),
          0,
          s * MathUtils.lerp(0.342 + 0.116 * motion + 2.31 * jump, 1.428, up),
          'ZXY',
        )
        elbow.rotation.set(
          MathUtils.lerp(-0.503, -0.195, up) - 1.193 * up * (1 - up),
          0,
          s * MathUtils.lerp(0.019, 1.387, up),
          'ZXY',
        )
        hand.rotation.set(0.062 * up, 0, Math.PI - 0.291 * up)
        const open = MathUtils.smoothstep(up, 0.29, 0.92)
        sign.scale.setScalar(Math.max(0.001, open))
        thumb.position.x = s * (0.119 - 0.177 * open)
        thumb.position.y = 0.027 + 0.036 * open
        const { hip, foot, leg } = feet[i]
        hip.position.y = 0.579 + rise
        const lift = Math.max(0, s * pass)
        const height = hip.position.y - (0.152 + jump + 0.27 * lift)
        const reach = s * (0.062 * (1 - motion) + 0.407 * step)
        const stride = Math.atan2(reach, height)
        hip.rotation.x = -stride
        foot.position.y = -Math.hypot(reach, height)
        leg.position.y = 0.5 * foot.position.y
        leg.scale.y = 0.142 - foot.position.y
        foot.rotation.set(stride - 0.613 * lift * s * step, s * 0.13, 0)
      }
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
