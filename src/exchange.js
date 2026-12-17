import { ExtrudeGeometry, Path, Shape } from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { box, group, line, part, TAU } from './toys.js'

const black = 0x19151c
const fabric = 0xed1224

// The three pieces and circular cutout follow the supplied mark in its
// original 512-unit coordinates. The outer face of the bag points down -Z.
function emblem(pack) {
  const handle = new Shape()
  handle.moveTo(205, 113)
  handle.bezierCurveTo(213, 78, 298, 78, 306, 113)
  handle.quadraticCurveTo(256, 107, 205, 113)

  const body = new Shape()
  body.moveTo(149, 229)
  body.bezierCurveTo(149, 163, 188, 131, 256, 131)
  body.bezierCurveTo(324, 131, 362, 163, 362, 229)
  body.lineTo(362, 276)
  body.quadraticCurveTo(362, 289, 349, 289)
  body.lineTo(162, 289)
  body.quadraticCurveTo(149, 289, 149, 276)
  body.closePath()
  const hole = new Path()
  hole.absarc(256, 192, 33, 0, TAU, true)
  body.holes.push(hole)

  const pocket = new Shape()
  pocket.moveTo(149, 327)
  pocket.quadraticCurveTo(149, 311, 165, 311)
  pocket.lineTo(346, 311)
  pocket.quadraticCurveTo(362, 311, 362, 327)
  pocket.lineTo(362, 364)
  pocket.quadraticCurveTo(362, 396, 330, 396)
  pocket.lineTo(181, 396)
  pocket.quadraticCurveTo(149, 396, 149, 364)
  pocket.closePath()

  const mark = new ExtrudeGeometry([handle, body, pocket], {
    depth: 7,
    bevelEnabled: false,
    curveSegments: 12,
  })
  mark.translate(-256, -242, 0)
  mark.rotateX(Math.PI)
  part(pack, mark, 0x100d12, 0, 0.084, -0.246, 0.00104, 0.00104, 0.00104)
}

// Parallel arch profiles for the fabric panels and zipper track.
function arch(r) {
  const path = new Shape()
  path.moveTo(-r, -0.37)
  path.lineTo(-r, 0.006)
  path.bezierCurveTo(-r, 0.006 + r * 0.69, -r * 0.62, 0.006 + r, 0, 0.006 + r)
  path.bezierCurveTo(r * 0.62, 0.006 + r, r, 0.006 + r * 0.69, r, 0.006)
  path.lineTo(r, -0.37)
  return path
}

export function exchange(pack) {
  const panel = arch(0.32)
  panel.quadraticCurveTo(0.32, -0.433, 0.236, -0.433)
  panel.lineTo(-0.236, -0.433)
  panel.quadraticCurveTo(-0.32, -0.433, -0.32, -0.37)
  const shell = new ExtrudeGeometry(panel, {
    depth: 0.248,
    bevelSize: 0.108,
    bevelThickness: 0.121,
    bevelSegments: 6,
    curveSegments: 12,
  })
  // Weld the bevel to the side panels to keep the canvas softly rounded.
  shell.deleteAttribute('uv')
  shell.deleteAttribute('normal')
  const bag = mergeVertices(shell)
  bag.computeVertexNormals()
  part(pack, bag, fabric, 0, 0, -0.124).finish = 'denim'
  emblem(pack)

  // A folded carry loop, dark zipper and a short pull at the side.
  line(
    pack,
    black,
    [
      [-0.123, 0.387, 0.034],
      [-0.103, 0.492, 0.034],
      [0, 0.512, 0.034],
      [0.103, 0.492, 0.034],
      [0.123, 0.387, 0.034],
    ],
    0.025,
  )
  const track = arch(0.427)
    .getPoints(10)
    .map((p) => [p.x, Math.max(-0.165, p.y), -0.111])
  line(pack, black, track, 0.017)
  box(pack, black, -0.436, -0.051, -0.122, 0.044, 0.067, 0.053, 0.012)
  const slider = group(pack, -0.454, -0.077, -0.137)
  box(slider, black, 0, -0.063, 0, 0.032, 0.142, 0.054, 0.013)

  // Raised front pocket with a lip over the second zip.
  box(pack, 0xd8091b, 0, -0.308, -0.245, 0.714, 0.384, 0.219, 0.092).finish = 'denim'
  box(pack, black, 0, -0.232, -0.354, 0.648, 0.028, 0.019, 0.008)
  box(pack, 0xf52129, 0, -0.169, -0.332, 0.712, 0.104, 0.101, 0.039).finish = 'denim'
  for (let i = -9; i <= 9; i++) box(pack, 0xff5550, i * 0.033, -0.18, -0.383, 0.019, 0.006, 0.003, 0.001)
  const tab = group(pack, 0.247, -0.228, -0.375)
  box(tab, 0x39323a, 0, -0.013, 0, 0.049, 0.043, 0.039, 0.01).finish = 'gloss'
  box(tab, black, 0, -0.077, -0.011, 0.036, 0.114, 0.021, 0.009)
  return (t) => {
    tab.rotation.z = 0.116 + 0.115 * Math.sin(t * 5)
    slider.rotation.x = 0.158 * Math.cos(t * 5)
  }
}
