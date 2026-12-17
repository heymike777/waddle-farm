import { group, ball, box, cyl, ring, shade, lathe, TAU } from './toys.js'

import { largestOrder } from './market.js'

export const customers = [
  { fur: 0xfff7ed, scarf: 0x37cc99, trim: 0xffbb59, size: 1 },
  { fur: 0xe59b61, scarf: 0xff455e, trim: 0xf57452, hat: 'beret', size: 0.96 },
  { fur: 0x96a6bd, scarf: 0xffbc28, trim: 0xffd686, hat: 'cap', size: 1.05 },
  { fur: 0xffd7bd, scarf: 0x9571ed, trim: 0xdcabff, hat: 'flower', size: 0.92 },
  { fur: 0x96594b, scarf: 0x4abdf4, trim: 0x70e2de, hat: 'beret', size: 1.04 },
  { fur: 0xfff2d5, scarf: 0xf37cb4, trim: 0xf987aa, hat: 'bow', size: 0.95 },
  { fur: 0xb59887, scarf: 0x87cb35, trim: 0xf9dc74, hat: 'cap', size: 1 },
]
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
export function eyes(head, x, y, z, size) {
  const all = []
  for (const s of sides) {
    const eye = group(head, s * x, y, z)
    eye.rotation.y = 0.33 * s
    ball(eye, 0x2b140e, 0, 0, 0, size * 0.84, size, size * 0.52)
    ball(eye, 0xffffff, -0.017, 0.035, size * 0.242, size * 0.24)
    all.push(eye)
  }
  return all
}
export function blink(all, t) {
  const a = 1 - 0.95 * Math.pow(Math.max(0, Math.cos(2.07 * t)), 450)
  for (const eye of all) eye.scale.y = a
}
export function yarn(parent, x = 0, y = 0, z = 0, size = 1) {
  const g = group(parent, x, y, z)
  ball(g, 0xff9951, 0, 0, 0, 0.455, 0.45, 0.45)
  for (const d of [-1, 1]) {
    const wrap = group(g)
    wrap.rotation.z = d * 0.77
    for (let n = 0; n < 3; n++)
      ring(wrap, n === 1 ? 0xffc475 : 0xf57b42, 0, d * (0.03 + n * 0.054), 0, 0.218 - 0.017 * n, 0.031)
  }
  g.scale.setScalar(size)
  return g
}
export function bunny(p, id, hills = false, eggs = false, mole = false, wool = false) {
  const { scarf, trim, hat, size } = customers[id]
  const fur = mole ? [0x513843, 0x645162, 0x775044, 0x423e53][id % 4] : customers[id].fur
  const base = group(p)
  base.scale.setScalar(size)
  shade(base, 0, 0, 1.56, 1.1, 0.014, 0.53)
  const body = group(base)
  ball(body, fur, 0, 0.51, 0, 0.73, 0.89, 0.67)
  const tail = ball(body, 0xfffdf1, 0, 0.348, -0.349, 0.31)
  const head = group(body, 0, 1.087, 0.026)
  head.rotation.order = 'YXZ'
  head.rotation.x = -0.56
  ball(head, fur, 0, 0, 0, 1.02, 0.871, 0.944)
  accessory(head, hat, scarf)
  if (mole) {
    ball(head, 0xffd69a, 0, -0.09, 0.41, 0.64, 0.39, 0.37)
    ball(head, 0xf57585, 0, 0, 0.59, 0.24, 0.18, 0.17)
    for (const sign of sides) {
      ring(head, 0xe3a348, sign * 0.215, 0.09, 0.442, 0.156, 0.023).rotation.x = TAU / 4
      for (let j = 0; j < 3; j++)
        ball(body, 0xffefcf, sign * (0.27 + j * 0.071), 0.52, 0.542, 0.064, 0.125, 0.08)
    }
  }
  const eye = eyes(
    head,
    mole ? 0.215 : 0.233,
    mole ? 0.09 : 0.003,
    mole ? 0.451 : 0.424,
    mole ? 0.118 : 0.148,
  )
  const ears = []
  for (const s of sides) {
    const ear = group(head, s * 0.213, 0.25, 0)
    ear.rotation.z = -s * 0.22
    ball(ear, fur, 0, 0.305, 0, 0.31, 0.854, 0.233)
    ball(ear, 0xffafa9, 0, 0.334, 0.064, 0.214, 0.67, 0.124)
    if (mole) ear.scale.setScalar(0.001)
    ears.push(ear)
    ball(head, 0xffbbaa, 0.318 * s, -0.079, 0.356, 0.144, 0.069, 0.062).rotation.y = s * 0.66
    ball(head, 0xfffbea, 0.068 * s, -0.102, 0.448, 0.169, 0.146, 0.11)
    ball(body, fur, 0.233 * s, 0.103, 0.07, 0.315, 0.212, 0.453)
    ball(body, fur, 0.329 * s, 0.589, 0.318, 0.246, 0.468, 0.239).rotation.x = -0.86
  }
  ball(head, 0xd97568, 0, -0.061, 0.511, 0.106, 0.075, 0.07)
  ball(head, 0x923623, 0, -0.17, 0.443, 0.128, 0.13, 0.098)
  ball(head, 0xff867d, 0, -0.196, 0.477, 0.081, 0.066, 0.049)
  ring(body, scarf, 0, 0.762, 0, 0.311, 0.117)
  box(body, scarf, 0.261, 0.606, 0.325, 0.169, 0.324, 0.066).rotation.z = 0.42
  const { basket, landing, fill } = harvestBasket(body, trim, hills, eggs, wool)
  return {
    base,
    head,
    landing,
    animate(time, { x, z, angle, hop, happy, received }, potatoes) {
      const t = time + id * 1.72
      blink(eye, t + 0.31)
      base.position.set(x, 0, z)
      base.rotation.y = angle + 0.085 * Math.sin(t * 1.4)
      body.position.y = 0.018 * Math.sin(t * 3) + 0.305 * happy + hop * 0.21
      body.rotation.x = 0.105 * hop
      const twitch = Math.max(0, Math.sin(2.1 * t)) ** 4
      tail.position.x = (0.052 * twitch + 0.104 * happy + 0.04 * hop) * Math.sin(18 * t)
      tail.position.y = 0.348 + 0.055 * hop + 0.074 * happy + 0.019 * twitch
      basket.rotation.x = -0.08 * hop
      head.rotation.y = Math.min(0.52, Math.max(0, -angle - 1.02)) * (1 - 0.75 * hop)
      head.rotation.z = 0.09 * Math.sin(t * 1.6) + 0.16 * happy
      ears[0].rotation.x = -0.299 + 0.096 * Math.sin(t * 2.8) - 0.23 * hop
      ears[1].rotation.x = -0.258 + 0.091 * Math.cos(t * 2.7) - 0.18 * hop
      fill(received, potatoes)
    },
  }
}
export function harvestBasket(body, trim, hills, eggs = false, wool = false) {
  const basket = group(body, 0, 0.349, 0.664)
  basket.scale.set(1.262, 1.291, 1.262)
  cyl(basket, 0xc97a29, 0, 0, 0, 0.257, 0.325, 1.18)
  for (let i = 0; i < 5; i++)
    ring(basket, i === 2 ? trim : 0xef9941, 0, -0.12 + i * 0.069, 0, 0.265 + i * 0.011, 0.023)
  cyl(basket, 0x914917, 0, 0.151, 0, 0.285, 0.024)
  for (let i = 0; i < 16; i++) {
    let a = (TAU * i) / 16
    cyl(basket, 0xe68c31, Math.sin(a) * 0.292, 0, Math.cos(a) * 0.292, 0.017, 0.319)
  }
  ring(basket, trim, 0, 0.178, 0, 0.307, 0.034)
  const contents = Array.from({ length: largestOrder }, (_, i) => {
    const a = i * 2.4
    const piece = group(basket, Math.cos(a) * 0.154, 0.23 + (i % 2) * 0.05, Math.sin(a) * 0.154)
    piece.rotation.set(Math.sin(a) * 0.33, 0, -Math.cos(a) * 0.33)
    const veg = group(piece)
    const spud = hills || eggs || wool ? group(piece) : null
    if (wool) yarn(spud, 0, 0.04, 0, 0.52)
    else if (eggs) ball(spud, 0xfff9e4, 0, 0.04, 0, 0.24, 0.31, 0.24)
    else if (spud) ball(spud, 0xffc262, 0, 0.04, 0, 0.25, 0.255, 0.23)
    ball(veg, 0xff7309, 0, 0, 0, 0.195, 0.34, 0.19)
    for (const s of sides)
      ball(veg, s > 0 ? 0x8ac926 : 0x50ac27, 0.036 * s, 0.18, 0, 0.087, 0.172, 0.08).rotation.z = -s * 0.42
    return { piece, veg, spud }
  })
  const landing = group(basket, 0, 0.25, 0)
  function fill(received, potatoes) {
    contents.forEach(({ piece, veg, spud }, i) => {
      piece.scale.setScalar(i < received ? 1 : 0.001)
      if (spud) {
        veg.scale.setScalar(potatoes ? 0.001 : 1)
        spud.scale.setScalar(potatoes ? 1 : 0.001)
      }
    })
  }
  return { basket, landing, fill }
}

export function carrot(p) {
  const root = group(p)
  lathe(root, 0xff790e, 0, 0, 0, [
    [0, -0.443],
    [0.042, -0.438],
    [0.069, -0.42],
    [0.096, -0.396],
    [0.126, -0.35],
    [0.157, -0.29],
    [0.171, -0.257],
    [0.172, -0.248],
    [0.165, -0.238],
    [0.178, -0.232],
    [0.194, -0.181],
    [0.207, -0.131],
    [0.211, -0.108],
    [0.204, -0.101],
    [0.214, -0.094],
    [0.222, -0.028],
    [0.225, 0.039],
    [0.218, 0.048],
    [0.225, 0.057],
    [0.224, 0.111],
    [0.216, 0.164],
    [0.195, 0.214],
    [0.157, 0.244],
    [0.087, 0.266],
    [0, 0.261],
  ]).finish = 'produce'
  for (let i = 0; i < 5; i++) {
    const leaf = group(root, 0, 0.228, 0)
    leaf.rotation.y = i * 2.399
    leaf.rotation.z = i === 0 ? 0.104 : 0.557 + i * 0.034
    ball(
      leaf,
      [0x96ce26, 0x78bf13, 0x65a910, 0x6dbb12, 0x62aa0e][i],
      0,
      0.135,
      0,
      0.113,
      0.313 + (i === 0 ? 0.088 : 0),
      0.108,
    )
  }
  return root
}

export function potato(p) {
  const root = group(p)
  ball(root, 0xffbf55, 0, 0.035, 0, 0.52, 0.63, 0.51).finish = 'produce'
  for (let i = 0; i < 11; i++) {
    const a = 2.4 * i,
      y = ((i % 4) - 1.5) * 0.121
    const radius = 0.251 * Math.sqrt(1 - (y / 0.315) ** 2)
    ball(root, 0xb36724, Math.sin(a) * radius, 0.035 + y, Math.cos(a) * radius, 0.052, 0.057, 0.052)
  }
  for (const s of sides)
    ball(root, s === 1 ? 0x52bb56 : 0x288e47, s * 0.105, 0.36, 0, 0.16, 0.31, 0.105).rotation.z = -s * 0.94
  return root
}
