import { ball, box, cyl, group, shade, PI } from './toys.js'
import { ovenBatch } from './baking.js'

export function loaf(parent) {
  const g = group(parent)
  box(g, 0xd36521, 0, -0.05, 0, 0.68, 0.27, 0.4, 0.105)
  box(g, 0xffac36, 0, 0.052, 0, 0.72, 0.31, 0.45, 0.15)
  for (const x of [-0.18, 0, 0.18]) ball(g, 0xffdf8b, x, 0.194, 0.01, 0.065, 0.038, 0.26).rotation.y = -0.42
  return g
}

// The striped counters are for selling. The brick hearth is where flour goes.
export function oven(parent, p, festival) {
  const g = group(parent, p.x - 0.8, 0, p.z - 0.73)
  g.rotation.y = 0.67
  g.scale.setScalar(festival ? 0.68 : 0.87)
  shade(g, 0, 0, 2.9, 2.1)
  box(g, 0x985032, 0, 0.38, 0, 1.98, 0.76, 1.37, 0.14)
  box(g, 0x512321, 0, 0.32, 0.68, 1.34, 0.48, 0.08)
  for (let k = -2; k <= 2; k++)
    cyl(g, 0xdc9048, k * 0.215, 0.28 + 0.12 * (k % 2 === 0), 0.74, 0.118, 0.36).rotation.x = PI / 2
  box(g, 0xffcb78, 0, 0.77, 0.08, 2.21, 0.19, 1.76)
  ball(g, 0xe95528, 0, 0.91, 0, 1.97, 1.92, 1.45)
  for (const [y, w, h, c] of [
    [1.82, 0.46, 0.95, 0xcb4828],
    [2.25, 0.6, 0.17, 0xffb345],
    [2.36, 0.4, 0.06, 0x622612],
  ])
    box(g, c, -0.38, y, -0.19, w, h, w, 0.045)
  ball(g, 0x491d20, 0, 1.03, 0.62, 1.28, 1.16, 0.42)
  for (let j = 0; j <= 8; j++) {
    const a = (PI * j) / 8
    box(
      g,
      j % 2 ? 0xffab5b : 0xffda8b,
      0.665 * Math.cos(a),
      1.01 + 0.63 * Math.sin(a),
      0.66,
      0.31,
      0.25,
      0.33,
      0.052,
    ).rotation.z = a
  }
  box(g, 0x86412b, 0, 0.86, 0.84, 1.48, 0.12, 0.63)
  const fire = group(g, 0, 0.94, 0.84)
  for (const x of [-0.3, 0, 0.3]) {
    ball(fire, 0xff6922, x, 0.15, 0, 0.34, x ? 0.35 : 0.54, 0.13)
    ball(fire, 0xffdf41, x, 0.1, 0.05, 0.23, 0.32, 0.12)
  }
  const bread = loaf(g)
  bread.position.set(0, 1.1, 0.96)
  const smoke = Array.from({ length: 3 }, () => ball(g, 0xffedd7, 0, 0, 0, 0.31))
  return (s, t, now) => {
    const baking =
      s.jobs[3] >> 4 >= 6 && s.jobs[3] >> 4 <= 9 && (ovenBatch(s, now)?.left ?? s.ready[4] - now) > 0
    fire.scale.y = baking ? 1.18 + 0.17 * Math.sin(t * 12) : 0.23
    bread.scale.setScalar(baking ? 0.001 : 1)
    smoke.forEach((o, j) => {
      const u = (t * 0.58 + j / 3) % 1
      o.position.set(-0.38 + u * u * 0.48, 2.35 + u * 1.12, -0.19)
      o.scale.setScalar(baking ? Math.sin(PI * u) : 0.001)
    })
  }
}
