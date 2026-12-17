import { group, ball, cyl, ring, box, shade, lathe } from './toys.js'
import { barn, windmill, tree, fence, flower } from './farm.js'
import { landmark } from './chapter-art.js'
import { carrot, potato } from './animals.js'

function cup(parent) {
  const g = group(parent, 0, 0, -0.36)
  const gold = 0xffb215
  const rim = 0xffde41
  shade(g, 0, 0, 4.2, 2.4)
  cyl(g, 0x793416, 0, 0.19, 0, 1.05, 0.38, 0.9)
  cyl(g, gold, 0, 0.47, 0, 0.82, 0.22, 0.82)
  lathe(g, gold, 0, 0, 0, [
    [0, 0.54],
    [0.63, 0.54],
    [0.28, 0.8],
    [0.26, 1.12],
    [0.72, 1.36],
    [1.05, 1.38],
    [1.26, 2.94],
    [1.07, 2.94],
    [0.85, 1.88],
    [0, 1.39],
  ])
  ring(g, rim, 0, 2.94, 0, 1.2, 0.12)
  for (const side of [-1, 1]) {
    const handle = ring(g, gold, 1.24 * side, 2.18, 0, 0.55, 0.13)
    handle.rotation.x = 0
    handle.scale.y *= 1.24
  }
  const prize = carrot(g)
  prize.position.set(0, 2.91, 0)
  prize.scale.setScalar(1.38)
  prize.rotation.z = -0.42
  for (let i = 0; i < 5; i++) {
    const spike = group(g, 0, 2.25, 1.15)
    spike.rotation.z = i * Math.PI * 0.4
    ball(spike, 0xfff7a2, 0, 0.18, 0, 0.34, 0.68, 0.15)
  }
}

export function island(root, weekly, index = 0) {
  const hills = index === 1 || index === 4 || index === 8
  // A little slice of the playable scene. The studio renders each version once.
  for (const [color, y, w, h, d] of [
    [0x83ffeb, -0.7, 11.8, 0.18, 6.45],
    [0xffd26e, -0.57, 11.3, 0.51, 5.9],
    [0xd8853e, -0.38, 10.8, 0.6, 5.45],
    [hills ? 0xe8c340 : 0x94d339, -0.21, 10.86, 0.42, 5.52],
  ]) {
    const land = cyl(root, color, 0, y, 0, w / 2, h, 0.98, 64)
    land.scale.z = d
  }
  for (const s of [-1, 1]) {
    tree(root, 4.16 * s, -0.6, 0.64, hills)
    tree(root, 3.2 * s, -1.62, 0.8, hills)
    flower(root, s * 3.1, 1.55, 1.06)
    flower(root, s * 3.58, 1.26, 0.79)
    for (let i = 0; i < 4; i++) {
      ball(root, i % 2 ? 0x66ae23 : 0x9aca2c, s * (4.41 - i * 0.24), 0.21, 0.42 + i * 0.17, 0.76, 0.76, 0.76)
    }
  }
  fence(root, -3.3, 0.74, -1.68, 1.47, 2)
  if (weekly) {
    cup(root)
    fence(root, 1.68, 1.47, 3.3, 0.74, 2)
    for (const s of [-1, 1]) {
      const post = group(root, 2.28 * s, 0, -0.55)
      cyl(post, 0xf5c775, 0, 1.35, 0, 0.065, 2.7)
      ball(post, 0xffd439, 0, 2.7, 0, 0.25)
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++)
          box(
            post,
            (i + j) % 2 ? 0x44277d : 0xfff6de,
            s * (0.18 + i * 0.29),
            2.41 - j * 0.29,
            Math.sin(i * 1.6) * 0.07,
            0.31,
            0.3,
            0.085,
            0.025,
          )
    }
  } else {
    const home = group(root, -1.17, 0, -0.94)
    home.scale.setScalar(0.91)
    if (hills) windmill(home, 0, 0)
    else barn(home, 0, 0)
    if (index >= 2) {
      const prop = landmark(root, index)
      prop.position.set(1.86, 0, 0.4)
      prop.rotation.y = -0.36
      prop.scale.setScalar(index === 4 ? 3 : index === 7 ? 2.45 : index >= 6 ? 1.32 : 1.97)
    } else {
      const garden = group(root, 1.98, 0, 0.5)
      garden.rotation.y = -0.32
      box(garden, 0xdd8b40, 0, 0.074, 0, 2.68, 0.22, 1.81, 0.1)
      box(garden, 0x934519, 0, 0.17, 0, 2.48, 0.15, 1.63, 0.075)
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const plant = hills ? potato(garden) : carrot(garden)
          plant.position.set(i * 0.75, 0.34, j * 0.52)
          plant.scale.setScalar(1.16)
        }
    }
  }
  for (const s of [-1, 1]) flower(root, s * 0.64, 2, 1.2)
}
