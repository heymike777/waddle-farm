import { group, ball, cyl, ring, lathe, TAU } from './toys.js'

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
export function harvestBasket(body, trim, product = 'carrot') {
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
    if (typeof product === 'function') product(piece)
    else if (product === 'wool') yarn(piece, 0, 0.04, 0, 0.52)
    else if (product === 'egg') ball(piece, 0xfff9e4, 0, 0.04, 0, 0.24, 0.31, 0.24)
    else if (product === 'potato') ball(piece, 0xffc262, 0, 0.04, 0, 0.25, 0.255, 0.23)
    else {
      ball(piece, 0xff7309, 0, 0, 0, 0.195, 0.34, 0.19)
      for (const s of sides)
        ball(piece, s > 0 ? 0x8ac926 : 0x50ac27, s * 0.036, 0.18, 0, 0.087, 0.172, 0.08).rotation.z =
          -s * 0.42
    }
    return piece
  })
  const landing = group(basket, 0, 0.25, 0)
  function fill(received) {
    contents.forEach((piece, i) => piece.scale.setScalar(i < received ? 1 : 0.001))
  }
  return { basket, landing, slots: contents, fill }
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
