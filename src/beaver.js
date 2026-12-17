import { ball, box, group, ring, shade } from './toys.js'
import { blink, eyes, harvestBasket } from './animals.js'

const sides = [-1, 1]
const gold = 0xffc42c
const cream = 0xffe6ae
const cocoa = 0x632f22

// The same sprout cap marks the hiring pad and the workers in every garden.
export function workCap(parent) {
  const cap = group(parent)
  ball(cap, gold, 0, 0, 0, 0.91, 0.53, 0.85)
  ball(cap, 0xe68816, 0, -0.045, 0.326, 0.85, 0.094, 0.54)
  ball(cap, gold, 0, -0.02, 0.332, 0.85, 0.093, 0.54)
  ball(cap, 0x268e76, 0, 0.257, 0, 0.126, 0.081, 0.126)
  const pin = group(cap, 0, 0.104, 0.39)
  pin.rotation.x = -0.5
  ball(pin, 0xfff8d7, 0, 0, 0, 0.215, 0.208, 0.056)
  for (const s of sides)
    ball(
      pin,
      s > 0 ? 0x35964d : 0x83bd29,
      s * 0.034,
      0.005 * s,
      0.03,
      0.063,
      s > 0 ? 0.127 : 0.098,
      0.029,
    ).rotation.z = -s * 0.69
  return cap
}

function paddle(body) {
  const tail = group(body, 0, 0.31, -0.24)
  ball(tail, cocoa, 0, 0, -0.21, 0.36, 0.19, 0.56)
  const blade = group(tail, 0, 0, -0.63)
  blade.scale.set(0.55, 0.17, 0.98)
  ball(blade, 0x71382b, 0, 0, 0, 1)
  // Follow the curved top of the flattened tail with small diamond scales.
  for (let row = -2; row <= 2; row++) {
    for (const x of row % 2 ? [-0.16, 0.16] : [0]) {
      const z = row * 0.135
      const tile = group(blade, x, Math.sqrt(0.25 - x * x - z * z), z)
      tile.rotation.x = Math.asin(z * 2)
      tile.rotation.z = -Math.asin(x * 2)
      box(tile, 0x95513b, 0, 0, 0, 0.176, 0.052, 0.176, 0.021).rotation.y = Math.PI / 4
    }
  }
  return tail
}

const denim = [0x1bb3a1, 0x3e91e5, 0x996dda, 0xdf5942, 0x54a84a]
export function beaver(parent, id = 0, potatoes = false, product = potatoes ? 'potato' : 'carrot') {
  const base = group(parent)
  shade(base, 0, -0.04, 1.66, 1.55, 0.014, 0.54)
  const body = group(base)
  const fur = id % 2 ? 0xb96a38 : 0xa9552a
  const cloth = denim[id % denim.length]
  const tail = paddle(body)
  ball(body, fur, 0, 0.552, 0, 0.824, 0.936, 0.762)
  ball(body, cloth, 0, 0.404, 0, 0.876, 0.648, 0.795)
  ring(body, cloth, 0, 0.627, 0, 0.34, 0.052)
  const head = group(body, 0, 1.137, 0.034)
  head.rotation.order = 'YXZ'
  ball(head, fur, 0, 0, 0, 1.135, 0.972, 0.967)
  const feet = []
  for (const s of sides) {
    const ear = group(head, s * 0.443, 0.262, 0)
    ear.rotation.y = s * 0.37
    ball(ear, fur, 0, 0, 0, 0.328, 0.351, 0.193)
    ball(ear, cocoa, 0, 0, 0.064, 0.209, 0.231, 0.105)
    ball(ear, 0xf39777, 0, -0.021, 0.096, 0.142, 0.159, 0.059)
    ball(head, fur, s * 0.326, -0.122, 0.18, 0.52, 0.486, 0.495)
    ball(head, 0xffa279, s * 0.389, -0.069, 0.424, 0.151, 0.078, 0.042).rotation.y = s * 0.58
    ball(head, cream, s * 0.136, -0.147, 0.44, 0.376, 0.309, 0.228)
    box(head, 0xfffff5, s * 0.06, -0.31, 0.48, 0.111, 0.182, 0.087, 0.026).rotation.z = s * 0.044
    ball(body, cloth, s * 0.238, 0.672, 0.276, 0.119, 0.342, 0.119).rotation.z = -s * 0.24
    ball(body, gold, s * 0.227, 0.643, 0.341, 0.084)
    ball(body, fur, s * 0.393, 0.597, 0.233, 0.251, 0.51, 0.257).rotation.x = -0.74
    ball(body, cocoa, s * 0.384, 0.532, 0.449, 0.231, 0.212, 0.274)
    const foot = group(base, s * 0.22, 0.107, 0.079)
    ball(foot, cocoa, 0, 0, 0, 0.359, 0.225, 0.51)
    feet.push(foot)
  }
  const eye = eyes(head, 0.242, 0.038, 0.439, 0.178)
  ball(head, 0x441d17, 0, -0.054, 0.552, 0.234, 0.154, 0.124)
  ball(head, 0x955142, -0.038, -0.023, 0.609, 0.064, 0.026, 0.018)
  const hat = workCap(head)
  hat.position.set(0, 0.376, 0.075)
  hat.rotation.z = -0.09
  const { basket, landing, fill } = harvestBasket(
    body,
    ['carrot', 'potato'].includes(product) ? 0xffce68 : cloth,
    product,
  )
  basket.position.z = 0.733
  return {
    base,
    head,
    landing,
    animate(time, { x, z, angle, phase = 0, walk = 0, received = 0, pickup = 0, throwing = 0 }) {
      const t = time + id * 1.72
      blink(eye, t + 0.31)
      base.position.set(x, 0, z)
      base.rotation.y = angle
      const stride = walk * Math.sin(phase)
      const push = walk * Math.cos(phase)
      const bob = Math.abs(push)
      for (const [j, foot] of feet.entries()) {
        const s = sides[j]
        foot.position.z = 0.079 + s * stride * 0.23
        foot.position.y = 0.107 + Math.max(0, s * push) * 0.146
        foot.rotation.x = -s * stride * 0.21
      }
      body.position.y = 0.014 * Math.sin(t * 3) + 0.061 * bob - 0.06 * pickup + 0.044 * throwing
      body.rotation.z = -0.065 * stride
      body.rotation.x = 0.066 * bob + 0.098 * pickup - 0.047 * throwing
      head.rotation.x = -0.51 + 0.185 * pickup - 0.074 * throwing + 0.022 * Math.sin(t * 3)
      head.rotation.z = 0.049 * stride + 0.04 * Math.sin(t * 2)
      tail.rotation.y = 0.23 + 0.32 * stride + 0.132 * Math.sin(t * 3)
      tail.rotation.x = -0.17 + 0.102 * bob + 0.046 * Math.sin(t * 4)
      basket.rotation.x = -0.082 * bob - 0.116 * throwing
      fill(received)
    },
  }
}
