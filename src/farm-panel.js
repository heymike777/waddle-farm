import { duck } from './duck.js'
import { beaver } from './beaver.js'
import { barn, fence, flower, tree, windmill } from './farm.js'
import { ball, group } from './toys.js'

// Compose two stills with the wardrobe camera, once per farm visit.
export function farmPanorama(roster, stage, welcome = false) {
  const autumn = [1, 4, 8].includes(stage)
  return roster.landscape(
    (root) => {
      for (const [x, y, size] of [
        [-5.8, 1.5, 1],
        [-1.25, 1.84, 0.67],
        [4, 1.57, 0.85],
      ]) {
        const cloud = group(root, x, y, -4)
        cloud.scale.setScalar(size)
        ball(cloud, 0xfffdf3, 0, 0, 0, 3.2, 0.78, 0.8)
        ball(cloud, 0xfffdf3, -0.36, 0.3, 0, 1.29)
        ball(cloud, 0xfffdf3, 0.51, 0.19, 0, 0.94)
      }
      ball(root, 0x8cce46, -2.6, -0.42, -3.4, 13, 3, 4)
      ball(root, 0xb9e044, 3.85, -0.27, -2.9, 11, 3.2, 4)
      ball(root, autumn ? 0xf3be42 : 0x95d431, 0, -0.93, 0, 24, 1.9, 13)
      const house = group(root, -3.37, 0, -0.15)
      house.scale.setScalar(0.9)
      barn(house, 0, 0)
      const mill = group(root, 2.74, 0, -0.74)
      mill.scale.setScalar(0.69)
      mill.rotation.y = -0.25
      windmill(mill, 0, 0)
      tree(root, -6.1, 0.13, 0.88, autumn)
      tree(root, 4.77, -0.15, 0.68, autumn)
      tree(root, 6, 0, 0.92, autumn)
      tree(root, -0.46, -1.65, 0.45, autumn)
      fence(root, 0.23, 0.68, 6.56, 1.62, 5)
      if (welcome) {
        const mascot = duck(root)
        mascot.animate(0.5, 0, 0, 0, 0)
        mascot.base.position.set(0, -1.42, 3.1)
        mascot.base.scale.setScalar(2.53)
        mascot.base.rotation.set(0.22, -0.23, -0.08)
        mascot.arms[1].shoulder.rotation.z = 1.65
      }
      for (const side of [-1, 1]) {
        for (let j = 0; j < 8; j++) {
          const x = side * (3.4 + j * 0.46)
          const height = 0.74 + 0.32 * Math.sin(j * 2.2)
          ball(root, j % 2 ? 0x77b51b : 0x579e24, x, 0.13, 2.16, 1.18, height, 1.03)
          if (j % 2) flower(root, x, 2.78, 1.36).rotation.x = 0.48
        }
      }
    },
    welcome ? { center: 1.55, tilt: 0.2, aspect: 0.5 } : { center: 1.19, tilt: 0.24, aspect: 0.375 },
  )
}

export function farmPanelArt(roster, stage) {
  const panorama = farmPanorama(roster, stage)
  const autumn = stage === 1
  const portrait =
    stage < 2 &&
    roster.landscape(
      (root) => {
        const helper = beaver(root, stage, autumn)
        helper.animate(0.34, { x: 0, z: 0, angle: 0.32, received: 5 })
        helper.head.rotation.x = -0.26
      },
      { size: 288, span: 1.73, center: 0.88, tilt: 0.31, aspect: 1.25 },
    )
  return { panorama, portrait }
}
