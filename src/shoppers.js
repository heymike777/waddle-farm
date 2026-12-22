import { BufferAttribute, Color } from 'three'
import { tailTube } from './tail.js'
import { geometry, part, group, ball, box, ring, shade, lathe, TAU } from './toys.js'
import { customers, harvestBasket, eyes, blink } from './animals.js'

// Queue slots match the market's persisted sale counter. Each garden has
// its own regulars, so revisiting a partly filled order keeps the same buyer.
const queues = [
  customers.map(() => 'rabbit'),
  ['dog', 'bear', 'cat', 'mole', 'fox', 'panda', 'raccoon'],
  ['panda', 'dog', 'fox', 'cat', 'bear', 'raccoon', 'rabbit'],
  ['cat', 'fox', 'bear', 'panda', 'dog', 'rabbit', 'raccoon'],
  ['raccoon', 'bear', 'dog', 'mole', 'panda', 'fox', 'cat'],
  ['cat', 'panda', 'raccoon', 'dog', 'fox', 'bear', 'rabbit'],
  ['dog', 'raccoon', 'bear', 'cat', 'panda', 'rabbit', 'fox'],
  ['bear', 'fox', 'cat', 'dog', 'raccoon', 'panda', 'rabbit'],
  ['fox', 'dog', 'panda', 'raccoon', 'bear', 'cat', 'mole'],
  ['rabbit', 'dog', 'cat', 'panda', 'raccoon', 'fox', 'bear'],
]
const coats = {
  dog: [0xffc777, 0xffe6bc, 0xe39c51],
  cat: [0xffad56, 0x98b2cb, 0xffefd9],
  bear: [0xb96834, 0xd78e50, 0x985434],
  mole: [0x513843, 0x645162, 0x775044],
  panda: [0xfff9ea],
  fox: [0xff772c],
  raccoon: [0x96a3b2, 0xb2b5bd],
}
const dark = 0x343043,
  chocolate = 0x6e351d,
  cream = 0xfff6df

function accessory(head, hat, color) {
  if (!hat) return
  const g = group(head, 0, 0.345, 0.155)
  if (hat === 'beret') {
    g.rotation.z = -0.21
    ball(g, color, 0, 0.052, 0, 0.91, 0.28, 0.74)
    ring(g, color, 0, 0, 0, 0.32, 0.05)
    ball(g, 0xffedb4, 0, 0.215, 0, 0.139)
  } else if (hat === 'cap') {
    ball(g, color, 0, 0, 0, 0.83, 0.39, 0.7)
    ball(g, color, 0, -0.035, 0.31, 0.75, 0.094, 0.43)
    ball(g, 0xfff1cc, 0, 0.19, 0, 0.106)
    ball(g, 0xfff1cc, 0, 0.066, 0.326, 0.14, 0.13, 0.051)
  } else {
    g.position.set(0.31, 0.34, 0.21)
    g.rotation.y = 0.49
    if (hat === 'flower') {
      for (let i = 0; i < 6; i++)
        ball(g, 0xfff8de, 0.12 * Math.cos((i * TAU) / 6), 0.12 * Math.sin((i * TAU) / 6), 0, 0.155)
      ball(g, 0xffb719, 0, 0, 0.06, 0.18)
    } else {
      for (const side of sides) ball(g, color, 0.128 * side, 0, 0, 0.21, 0.26, 0.106).rotation.z = side * 0.41
      ball(g, 0xffde80, 0, 0, 0.025, 0.145)
    }
  }
}
const sides = [-1, 1]

function ears(head, kind, fur) {
  if (kind === 'mole') return []
  return sides.map((s) => {
    const ear = group(head, 0, 0, 0)
    if (kind === 'rabbit') {
      ear.position.set(s * 0.213, 0.25, 0)
      ear.rotation.z = -s * 0.22
      ball(ear, fur, 0, 0.305, 0, 0.31, 0.854, 0.233)
      ball(ear, 0xffafa9, 0, 0.334, 0.064, 0.214, 0.67, 0.124)
    } else if (kind === 'dog') {
      ear.position.set(s * 0.426, 0.219, 0.013)
      ear.rotation.z = s * 0.28
      ball(ear, chocolate, 0, -0.214, 0, 0.286, 0.704, 0.388)
      ball(ear, chocolate, 0, -0.328, 0.041, 0.294, 0.437, 0.342)
    } else if (kind === 'cat' || kind === 'fox') {
      ear.position.set(s * 0.325, 0.239, 0)
      ear.rotation.z = -s * 0.39
      ear.rotation.y = s * 0.24
      const tip = kind === 'fox' ? dark : fur
      lathe(ear, tip, 0, 0, 0, [
        [0, -0.04],
        [0.213, 0],
        [0.197, 0.124],
        [0.139, 0.291],
        [0.078, 0.4],
        [0.042, 0.437],
        [0, 0.448],
      ]).scale.z = 0.72
      if (kind === 'fox') ball(ear, fur, 0, 0.09, 0, 0.436, 0.43, 0.306)
      lathe(ear, kind === 'fox' ? cream : 0xff9ca5, 0, 0.044, 0.116, [
        [0, 0],
        [0.126, 0.04],
        [0.11, 0.12],
        [0.041, 0.282],
        [0, 0.301],
      ]).scale.z = 0.42
      ear.rotation.x = -0.19
    } else {
      ear.position.set(s * 0.391, 0.31, 0)
      ear.rotation.y = s * 0.37
      const round = kind === 'raccoon' ? 0.316 : 0.39
      ball(ear, kind === 'panda' ? dark : fur, 0, 0, 0, round, round, 0.205)
      ball(ear, kind === 'bear' ? 0xffba8b : 0x544452, 0, 0, 0.077, round * 0.62, round * 0.62, 0.108)
    }
    return ear
  })
}

function face(head, kind, fur) {
  if (kind === 'mole') {
    ball(head, 0xffd69a, 0, -0.09, 0.41, 0.64, 0.39, 0.37)
    ball(head, 0xf57585, 0, 0, 0.59, 0.24, 0.18, 0.17)
    for (const s of sides) ring(head, 0xe3a348, s * 0.215, 0.09, 0.442, 0.156, 0.023).rotation.x = TAU / 4
    return eyes(head, 0.215, 0.09, 0.451, 0.118)
  }
  const rabbit = kind === 'rabbit',
    cat = kind === 'cat',
    dog = kind === 'dog',
    bear = kind === 'bear'
  const masked = kind === 'panda' || kind === 'raccoon'
  for (const s of sides) {
    if (masked) {
      const patch = group(head, s * 0.216, 0.023, 0.404)
      patch.rotation.y = 0.43 * s
      patch.rotation.z = s * (kind === 'panda' ? -0.56 : 0.12)
      ball(patch, dark, 0, 0, 0, kind === 'panda' ? 0.246 : 0.422, kind === 'panda' ? 0.342 : 0.21, 0.114)
    }
    if (bear) ball(head, 0xffcf91, s * 0.215, 0.166, 0.394, 0.106, 0.048, 0.045).rotation.z = -s * 0.19
    if (dog && s === -1) ball(head, 0xad5729, -0.217, 0.044, 0.382, 0.308, 0.321, 0.112).rotation.y = -0.43
    if (kind === 'fox') {
      ball(head, cream, s * 0.257, -0.118, 0.302, 0.526, 0.305, 0.288).rotation.z = s * 0.26
      ball(head, cream, s * 0.214, 0.155, 0.405, 0.1, 0.047, 0.034).rotation.z = -s * 0.24
    }
    if (cat)
      for (const n of [-1, 1]) {
        const whisker = ball(head, 0x673e35, s * 0.407, -0.108 + 0.046 * n, 0.368, 0.329, 0.024, 0.026)
        whisker.rotation.y = s * 0.29
        whisker.rotation.z = n * s * 0.18
      }
    if (!masked) ball(head, 0xffad9e, 0.325 * s, -0.067, 0.36, 0.15, 0.074, 0.062).rotation.y = s * 0.66
    if (!bear)
      ball(
        head,
        cream,
        (rabbit ? 0.068 : 0.086) * s,
        -0.108,
        0.446,
        rabbit ? 0.169 : 0.218,
        rabbit ? 0.146 : 0.174,
        rabbit ? 0.11 : 0.154,
      )
  }
  if (dog) ball(head, cream, 0, 0.069, 0.439, 0.184, 0.491, 0.076).rotation.x = -0.245
  if (bear) ball(head, 0xffdfa9, 0, -0.104, 0.435, 0.486, 0.33, 0.213)
  if (cat)
    for (let k = -1; k <= 1; k++) {
      const stripe = ball(
        head,
        fur === 0xffad56 ? 0xc7652c : 0x67788c,
        k * 0.117,
        0.235 + 0.027 * Math.abs(k),
        0.387,
        0.063,
        0.217,
        0.048,
      )
      stripe.rotation.x = -0.65
      stripe.rotation.z = -k * 0.29
    }
  if (dog || rabbit) {
    ball(head, 0x923623, 0, -0.175, 0.449, 0.135, 0.13, 0.098)
    ball(head, 0xff8292, 0, -0.204, 0.484, dog ? 0.12 : 0.081, dog ? 0.13 : 0.066, 0.059)
  }
  const nose = cat || rabbit ? 0.109 : bear || dog ? 0.189 : 0.142
  ball(
    head,
    cat || rabbit ? 0xe17975 : 0x341a19,
    0,
    -0.051,
    bear ? 0.54 : rabbit ? 0.511 : 0.527,
    nose,
    nose * 0.707,
    nose * 0.58,
  )
  return eyes(
    head,
    masked ? 0.212 : 0.233,
    rabbit ? 0.003 : 0.028,
    masked ? 0.46 : 0.426,
    rabbit ? 0.148 : 0.156,
  )
}

// Build one smooth, banded tail per coat and share its geometry across the queues.
// Only the tail pivot moves each frame.
function brush(kind, fur) {
  const cat = kind === 'cat'
  const bushy = kind === 'fox' || kind === 'raccoon'
  const width = (u) => {
    const radius = bushy ? 0.105 + 0.098 * Math.sin(Math.PI * u) : cat ? 0.093 : 0.111
    const cap = Math.max(0, (u - 0.82) / 0.18)
    return radius * Math.sqrt(Math.max(0, 1 - cap * cap))
  }
  const { mesh, wag } = tailTube(bushy ? 0.87 : 0.78, width, 0, (ring) => {
    ring.pitch = cat ? 0.08 + 1.52 * ring.u : 0.2 + 0.68 * ring.u
  })
  wag(0)
  const { uv } = mesh.attributes
  const colors = new BufferAttribute(new Float32Array(uv.count * 3), 3)
  const color = new Color()
  for (let i = 0; i < uv.count; i++) {
    const u = 1 - uv.getY(i)
    let tint = fur
    if (kind === 'raccoon' && Math.floor(u * 6) % 2) tint = dark
    if (cat && (Math.abs(u - 0.38) < 0.064 || Math.abs(u - 0.7) < 0.064))
      tint = fur === 0xffad56 ? 0xb8602e : 0x687790
    if ((kind === 'dog' || kind === 'fox') && u > 0.7) tint = cream
    color.setHex(tint)
    colors.setXYZ(i, color.r, color.g, color.b)
  }
  mesh.setAttribute('color', colors)
  return mesh
}

function makeTail(body, kind, fur) {
  if (['cat', 'dog', 'fox', 'raccoon'].includes(kind)) {
    const shape = geometry('brush:' + kind + ':' + fur, () => brush(kind, fur))
    const tail = part(body, shape, 0xffffff, 0, 0.35, -0.29)
    tail.finish = 'stripedTail'
    return tail
  }
  return ball(body, kind === 'rabbit' ? 0xfffdf1 : fur, 0, 0.348, -0.349, 0.31)
}

export function shopper(parent, id, zone = 0) {
  const kind = queues[zone][id]
  const { scarf, trim, hat, size } = customers[id]
  const palette = coats[kind]
  const fur = kind === 'rabbit' ? customers[id].fur : palette[(id + zone) % palette.length]
  const paws = kind === 'panda' || kind === 'raccoon' || kind === 'fox' ? dark : fur
  const base = group(parent)
  base.scale.setScalar(size)
  shade(base, 0, 0, 1.56, 1.1, 0.014, 0.53)
  const body = group(base)
  ball(body, fur, 0, 0.51, 0, kind === 'bear' ? 0.843 : 0.73, 0.89, 0.67)
  const tail = makeTail(body, kind, fur)
  const head = group(body, 0, 1.087, 0.026)
  head.rotation.order = 'YXZ'
  head.rotation.x = -0.56
  ball(head, fur, 0, 0, 0, 1.02, 0.871, 0.944)
  const earPair = ears(head, kind, fur)
  const eye = face(head, kind, fur)
  if (kind === 'rabbit' || kind === 'mole' || kind === 'dog' || hat === 'flower' || hat === 'bow')
    accessory(head, hat, scarf)
  for (const s of sides) {
    ball(body, paws, 0.233 * s, 0.103, 0.07, 0.315, 0.212, 0.453)
    ball(body, paws, 0.329 * s, 0.589, 0.318, 0.246, 0.468, 0.239).rotation.x = -0.86
    if (kind === 'mole')
      for (let j = 0; j < 3; j++)
        ball(body, 0xffefcf, s * (0.27 + j * 0.071), 0.52, 0.542, 0.064, 0.125, 0.08)
  }
  ring(body, scarf, 0, 0.762, 0, 0.311, 0.117)
  box(body, scarf, 0.261, 0.606, 0.325, 0.169, 0.324, 0.066).rotation.z = 0.42
  const { basket, landing, slots, fill } = harvestBasket(body, trim, ['carrot', 'potato', 'egg', 'wool'][zone])
  return {
    base,
    landing,
    slots,
    kind,
    animate(time, { x, z, angle, hop, happy, received, scale = 1 }) {
      const t = time + id * 1.72
      base.scale.setScalar(size * Math.max(0.001, scale))
      blink(eye, t + 0.31)
      base.position.set(x, 0, z)
      base.rotation.y = angle + 0.085 * Math.sin(t * 1.4)
      body.position.y = 0.018 * Math.sin(t * 3) + 0.305 * happy + hop * 0.21
      body.rotation.x = 0.105 * hop
      basket.rotation.x = -0.08 * hop
      const glance = kind === 'rabbit' ? 1.02 : 0.83 + 0.075 * Math.sin(1.7 * t)
      head.rotation.y = Math.min(0.69, Math.max(0, -angle - glance)) * (1 - 0.75 * hop)
      head.rotation.z = 0.09 * Math.sin(t * 1.6) + 0.16 * happy
      const twitch = Math.max(0, Math.sin(2.1 * t)) ** 4
      if (kind === 'rabbit') {
        tail.position.x = (0.052 * twitch + 0.104 * happy + 0.04 * hop) * Math.sin(18 * t)
        tail.position.y = 0.348 + 0.055 * hop + 0.074 * happy + 0.019 * twitch
      } else {
        const dog = kind === 'dog'
        tail.rotation.y = (dog ? 0.65 : 0.33) * Math.sin(t * (dog ? 8 : 2.7)) + 0.22 * happy
        tail.rotation.x = 0.1 * Math.cos(t * 3) + 0.16 * hop
      }
      earPair.forEach((ear, j) => {
        const perk = Math.sin(t * 2.8 + j)
        if (kind === 'rabbit') ear.rotation.x = -0.28 + 0.094 * perk - 0.2 * hop
        else if (kind === 'dog') ear.rotation.z = sides[j] * (0.28 + 0.075 * perk + 0.48 * hop + 0.31 * happy)
        else ear.rotation.x = -0.13 + 0.06 * perk + 0.11 * twitch
      })
      fill(received)
    },
  }
}
