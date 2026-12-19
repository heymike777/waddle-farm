import { ExtrudeGeometry, LatheGeometry, MathUtils, Shape, Vector2 } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, box, geometry, group, lathe, line, part, ring, shade } from './toys.js'

const sides = [-1, 1]
const ink = 0x141126
const periwinkle = 0xe4e2f4
const violet = 0x6743ee
const gold = 0xffbb39
const aqua = 0x58ffed

function star(parent, x, y, z, size, color) {
  const shape = geometry('magicSpark', () => {
    const path = new Shape()
    path.moveTo(0, 1)
    path.quadraticCurveTo(0.135, 0.175, 0.843, 0)
    path.quadraticCurveTo(0.135, -0.175, 0, -1)
    path.quadraticCurveTo(-0.135, -0.175, -0.843, 0)
    path.quadraticCurveTo(-0.135, 0.175, 0, 1)
    return new ExtrudeGeometry(path, {
      depth: 0.11,
      bevelSize: 0.023,
      bevelThickness: 0.042,
      bevelSegments: 2,
      curveSegments: 5,
    })
  })
  const spark = part(parent, shape, color, x, y, z, size, size, size)
  spark.finish = 'aether'
  return spark
}

function hatShape() {
  const mesh = new LatheGeometry(
    [
      [0, 0],
      [0.543, -0.032],
      [0.56, 0.041],
      [0.512, 0.193],
      [0.431, 0.31],
      [0.346, 0.428],
      [0.245, 0.539],
      [0.159, 0.648],
      [0.093, 0.737],
      [0.051, 0.792],
      [0, 0.811],
    ].map(([r, y]) => new Vector2(r, y)),
    40,
  )
  // Curl the tip left while keeping the base flush with the band.
  const positions = mesh.attributes.position
  for (let i = 0; i < positions.count; i++) {
    const y = positions.getY(i)
    const bend = Math.max(0, y - 0.18)
    const x = positions.getX(i)
    positions.setXYZ(i, x - 1.42 * bend * bend, y + x * bend * 0.68, positions.getZ(i) + 0.21 * bend * bend)
  }
  mesh.computeVertexNormals()
  return mesh
}

function hat(head) {
  const cap = group(head, 0, 0.468, -0.033)
  const brim = lathe(cap, periwinkle, 0, 0, 0, [
    [0, 0],
    [0.54, -0.063],
    [0.781, -0.065],
    [0.862, -0.039],
    [0.884, 0],
    [0.864, 0.036],
    [0.766, 0.062],
    [0.496, 0.085],
    [0, 0.073],
  ])
  brim.scale.z = 0.876
  const piping = ring(cap, violet, 0, -0.017, 0, 0.866, 0.024)
  piping.scale.y *= 0.876
  part(cap, geometry('magicHat', hatShape), periwinkle, 0, 0.03, 0).finish = 'moonSilk'
  lathe(cap, ink, 0, 0, 0, [
    [0.56, 0.075],
    [0.576, 0.094],
    [0.524, 0.24],
    [0.492, 0.257],
  ])
  ring(cap, gold, 0, 0.105, 0, 0.568, 0.014)
  const clasp = group(cap, 0.076, 0.177, 0.538)
  clasp.rotation.set(-0.32, 0.138, Math.PI / 4, 'YXZ')
  box(clasp, gold, 0, 0, 0, 0.216, 0.216, 0.068, 0.03)
  box(clasp, violet, 0, 0, 0.039, 0.156, 0.156, 0.054, 0.023)
  star(clasp, 0, 0, 0.072, 0.081, 0xffffff).rotation.z = -Math.PI / 4
  const pin = star(cap, -0.556, 0.835, 0.097, 0.133, 0xffdb5d)
  star(cap, -0.214, 0.494, 0.33, 0.089, violet).rotation.x = -0.52
  star(cap, -0.067, 0.399, 0.405, 0.046, violet).rotation.x = -0.52
  return (t, phase, motion, cast) => {
    cap.rotation.z = 0.089 + 0.028 * Math.sin(2.84 * t) + 0.045 * motion * Math.sin(phase) - 0.108 * cast
    pin.rotation.z = 0.165 * Math.sin(4 * t) + cast * 1.41
  }
}

function face(head) {
  box(head, ink, 0, 0, 0, 1.187, 0.923, 1.104, 0.272).finish = 'obsidian'
  const eyes = sides.map((s) => {
    const eye = group(head, s * 0.233, -0.017, 0.553)
    ball(eye, 0xffffff, 0, 0, 0, 0.123, 0.26, 0.054).finish = 'aether'
    const glint = star(head, s * 0.233, -0.017, 0.562, 0.161, 0xffea75)
    ball(head, 0xff87c0, s * 0.351, -0.151, 0.549, 0.15, 0.063, 0.035).finish = 'aether'
    return { eye, glint }
  })
  line(
    head,
    0xfcf7ff,
    [
      [-0.077, -0.122, 0.554],
      [0, -0.164, 0.554],
      [0.077, -0.122, 0.554],
    ],
    0.016,
  ).finish = 'aether'
  for (const s of sides) ball(head, 0xfcf7ff, s * 0.077, -0.122, 0.554, 0.032).finish = 'aether'
  return (t, cast) => {
    const blink = 1 - 0.943 * Math.max(0, Math.cos(t * 2.114 + 2.32)) ** 398
    for (const { eye, glint } of eyes) {
      const size = Math.max(0.001, 1 - cast)
      eye.scale.set(size, size * blink, size)
      glint.scale.setScalar(Math.max(0.001, 0.161 * cast))
    }
  }
}

function spell(body) {
  // Start at the two palms, then scatter in arcs on either side of the hat.
  return sides.flatMap((s) =>
    [0, 1, 2].map((i) => {
      const cube = group(body)
      const size = [0.212, 0.142, 0.094][i]
      box(cube, [0x506cff, 0x985aff, 0x3eebca][i], 0, 0, 0, size, size, size, 0.026).finish = 'gloss'
      star(cube, 0, 0, size * 0.505, size * 0.41, 0xffffff)
      return { cube, s, i }
    }),
  )
}

export function magicblock(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  const shadow = shade(base, 0, 0, 2.14, 1.58, 0.012, 0.53)
  const cloak = lathe(body, violet, 0, 0.854, 0, [
    [0, -0.427],
    [0.388, -0.472],
    [0.529, -0.462],
    [0.567, -0.427],
    [0.544, -0.348],
    [0.452, 0.025],
    [0.437, 0.179],
    [0.374, 0.337],
    [0, 0.413],
  ])
  cloak.finish = 'twilight'
  ring(body, gold, 0, 0.48, 0, 0.549, 0.018)
  const head = group(body, 0, 1.609, 0.041)
  const pose = face(head)
  const tip = !look.hats || look.hats === 'none' ? hat(head) : null
  ring(body, periwinkle, 0, 1.143, 0, 0.408, 0.079)
  const pendant = group(body, 0, 1.003, 0.446)
  pendant.rotation.x = -0.296
  box(pendant, gold, 0, 0, 0, 0.231, 0.231, 0.097, 0.046).rotation.z = Math.PI / 4
  box(pendant, ink, 0, 0, 0.054, 0.178, 0.178, 0.057, 0.026).rotation.z = Math.PI / 4
  star(pendant, 0, 0, 0.087, 0.108, aqua)
  const arms = sides.map((s) => {
    const shoulder = group(body, 0.402 * s, 1.075, 0.064)
    lathe(shoulder, 0x4630b6, 0, 0, 0, [
      [0, -0.398],
      [0.201, -0.394],
      [0.223, -0.363],
      [0.159, -0.016],
      [0.124, 0.056],
      [0, 0.111],
    ])
    ring(shoulder, gold, 0, -0.357, 0, 0.205, 0.023)
    ball(shoulder, periwinkle, 0, -0.47, 0, 0.304, 0.313, 0.302)
    ball(shoulder, periwinkle, -s * 0.105, -0.452, 0.089, 0.144, 0.173, 0.158)
    const boot = group(body, s * 0.21, 0.454, 0)
    box(boot, ink, 0, -0.123, 0.063, 0.298, 0.292, 0.437, 0.134)
    return { shoulder, boot }
  })
  const harness = group(body, 0, 0.931, -0.701)
  harness.scale.setScalar(0.891)
  const rack = group(body, 0, 1.542, -0.981)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'magicblock')
  const blocks = spell(body)
  const gesture = harvestGesture()
  return {
    base,
    root,
    rack,
    arms,
    harness,
    blocks,
    collect: gesture.collect,
    animate(t, phase, motion, jump, turn) {
      const dt = gesture.effectTime(t)
      const cast = gesture.amount(t)
      const bob = Math.sin(3.2 * t)
      const roll = -0.169 * turn + 0.045 * Math.sin(t * 2.35)
      const lean = 0.179 * motion
      const rise = 0.076 * bob + 0.053 * motion + 0.091 * cast + jump
      body.position.set(0.97 * roll, rise, -0.97 * lean)
      body.rotation.set(lean, 0.063 * Math.sin(1.7 * t), roll, 'YXZ')
      head.rotation.set(-0.398 - 0.138 * motion - 0.086 * cast, 0.127 * turn, -0.5 * roll, 'YXZ')
      shadow.scale.x = 2.14 - 0.97 * rise
      shadow.scale.y = shadow.scale.x * 0.68
      pose(t, cast)
      tip?.(t, phase, motion, cast)
      for (const [i, s] of sides.entries()) {
        arms[i].shoulder.rotation.set(
          -0.35 + 0.32 * motion - 0.192 * cast,
          0,
          s * (0.66 + 0.134 * bob + 0.39 * motion + 1.073 * cast + 1.35 * jump),
          'ZXY',
        )
        arms[i].boot.rotation.set(
          0.186 + 0.665 * motion + 0.219 * Math.sin(phase) * s * motion,
          0.107 * s,
          0.087 * s,
        )
      }
      for (const { cube, s, i } of blocks) {
        const u = MathUtils.clamp((dt - 0.04 - i * 0.037) / 0.55, 0, 1)
        const height = (1.68 - i * 0.26) * u * (2.03 - u)
        cube.position.set(
          s * (0.866 + 0.27 * Math.sin(Math.PI * u) - 0.29 * u + 0.064 * i),
          1.179 + height,
          0.307 + 0.134 * Math.cos(4 * u + i),
        )
        cube.rotation.set(-0.346 + 0.344 * Math.sin(6 * u), s * (u * 2.46 - 1.16), s * (u * 3.35 + i))
        cube.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * u) ** 0.53))
      }
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
