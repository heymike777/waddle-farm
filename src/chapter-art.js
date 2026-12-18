import { oven, loaf } from './oven.js'
import { dairy, mixedAt, mixedNests, eggBin } from './mixed-pen.js'
import { helperSlot, henSlot, cowSlot, isHire, onShift } from './economy.js'
import { millAt } from './mill.js'
import { shopper } from './shoppers.js'
import { walkWorker } from './worker-motion.js'
import { beaver, workCap } from './beaver.js'
import { group, ball, cyl, ring, box, shade, PI, TAU } from './toys.js'
import { penFences } from './pen-fences.js'
import { grazingPatch, henPace, penScene, produceBasket, feedTrough, nestBeds } from './coop-art.js'
import { grazingMotion } from './grazing-motion.js'
import { carrot } from './animals.js'
import { windmill, fence, counter } from './farm.js'
import { buildSites, station, cropAt, plotEnd, nearSite, dairyCow, secondCow } from './work-sites.js'
import { prime, festivalStalls, orderFor, upgrades, storagePad } from './chapter.js'
const sides = [-1, 1],
  ivory = 0xfff9df,
  ink = 0x39211f,
  gold = 0xffac20
export const colors = [
  0xe63c26, 0x8548d9, 0xffa914, 0x1ba69e, 0x9463e6, 0x369ed8, 0xeb5778, 0xf47d9e, 0x478ec5, 0xe94059,
]
function critter(parent, kind) {
  const base = group(parent),
    body = group(base),
    hen = kind === 2,
    cow = kind === 5
  const coat = hen ? 0xfffcf4 : cow ? 0xfff9e8 : 0xfff2d5
  const face = group(body, 0, hen ? 0.78 : 0.67, hen ? 0.18 : 0.48)
  shade(base, 0, 0, 1.42, 1.19)
  ball(body, coat, 0, 0.47, 0, 0.85, 0.66, hen ? 0.86 : 1.04)
  const fleece = group(body)
  if (kind === 3)
    for (let j = 0; j < 12; j++) {
      const a = j * 2.4
      ball(fleece, ivory, 0.31 * Math.cos(a), 0.51 + 0.16 * Math.sin(j * 4), 0.33 * Math.sin(a), 0.48)
    }
  const feet = []
  for (const s of sides) {
    for (const z of hen ? [0] : [-0.27, 0.27]) {
      const leg = group(base, s * 0.19, 0.28, z)
      const stem = cyl(leg, hen ? gold : ink, 0, -0.106, 0, 0.065, 0.24)
      ball(leg, hen ? gold : ink, 0, -0.215, 0.034, 0.18, 0.13, 0.22)
      feet.push({ leg, stem })
    }
    if (hen) {
      ball(body, ivory, 0.39 * s, 0.48, 0, 0.23, 0.39, 0.56).rotation.x = 0.32
      ball(body, ivory, 0.11 * s, 0.66, -0.34, 0.23, 0.47, 0.29).rotation.x = -0.69
    } else {
      ball(face, cow ? ink : 0x633f3c, 0.33 * s, 0.08, 0, 0.33, 0.16, 0.17).rotation.z = s * 0.33
      if (cow) {
        cyl(face, gold, s * 0.22, 0.27, 0, 0.08, 0.23, 0.24).rotation.z = s * -0.36
        ball(body, ink, 0.32 * s, 0.57, -0.1, 0.24, 0.42, 0.49)
      }
    }
  }
  ball(face, kind === 3 ? 0x593a36 : coat, 0, 0, 0, 0.68, 0.64, 0.65)
  for (const s of sides) {
    ball(face, 0x20172a, s * 0.154, 0.025, 0.284, 0.088, 0.12, 0.08)
    ball(face, 0xffffff, s * 0.154 - 0.012, 0.048, 0.322, 0.032)
    ball(face, 0xff977f, s * 0.196, -0.072, 0.246, 0.109, 0.058, 0.052)
  }
  if (hen) {
    for (let j = -1; j <= 1; j++)
      ball(face, 0xf62c1e, 0, 0.303, 0.14 * j, 0.154, j === 0 ? 0.285 : 0.21, 0.187)
    ball(face, 0xf54719, 0, -0.18, 0.309, 0.139, 0.174, 0.133)
    ball(face, gold, 0, -0.071, 0.348, 0.236, 0.145, 0.22)
  } else if (cow) {
    const muzzle = group(face, 0, -0.138, 0.284)
    ball(muzzle, 0xffb39a, 0, 0, 0, 0.55, 0.31, 0.26)
    for (const s of sides) ball(muzzle, 0x804437, 0.12 * s, 0.016, 0.126, 0.057)
    ring(body, 0xe72d24, 0, 0.47, 0.32, 0.346, 0.044)
    ball(body, gold, 0, 0.325, 0.69, 0.17)
    return { base, pose: grazingMotion(base, body, face, muzzle, feet) }
  } else {
    for (const s of [-1, 0, 1]) ball(face, ivory, 0.169 * s, 0.237, 0.135, 0.251, 0.22, 0.266)
    const muzzle = group(face, 0, -0.073, 0.32)
    ball(muzzle, 0x805645, 0, -0.045, -0.03, 0.25, 0.16, 0.125)
    ball(muzzle, 0xf3a4a0, 0, 0, 0.027, 0.127, 0.083, 0.061)
    return { base, pose: grazingMotion(base, body, face, muzzle, feet, true) }
  }
  return {
    base,
    pose(t, working) {
      const step = Math.sin(t * 7)
      body.position.y = 0.045 * Math.abs(step)
      face.rotation.x = working ? 0.5 + 0.4 * Math.sin(t * 6) : 0.045 * Math.sin(t * 3)
      face.rotation.z = 0.1 * Math.sin(t * 2)
      feet.forEach(({ leg }, j) => (leg.rotation.x = (j % 2 ? 1 : -1) * 0.34 * step))
    },
  }
}
function hive(parent) {
  const g = group(parent)
  for (let j = 0; j < 5; j++)
    cyl(g, j % 2 ? gold : 0xffcd39, 0, 0.12 + j * 0.157, 0, 0.463 - 0.017 * j * j, 0.167, 0.95)
  ball(g, 0x642916, 0, 0.24, 0.43, 0.21, 0.23, 0.077)
  return g
}
function shop(p, color) {
  const g = group(p)
  shade(g, 0, 0, 2.4, 1.7)
  box(g, 0xc2712e, 0, 0.45, 0, 1.62, 0.89, 1.12, 0.09)
  box(g, 0xffcf73, 0, 0.91, 0, 1.84, 0.147, 1.28)
  for (const s of sides) box(g, 0x914123, s * 0.72, 1.27, -0.32, 0.11, 1.33, 0.11)
  for (let j = -3; j <= 3; j++) {
    const c = j % 2 ? color : ivory
    box(g, c, j * 0.285, 1.9, 0, 0.31, 0.19, 1.54).rotation.x = 0.26
    ball(g, c, j * 0.285, 1.65, 0.71, 0.287, 0.34, 0.15)
  }
  return g
}
function appleTree(parent, x, z) {
  const g = group(parent, x, 0, z)
  cyl(g, 0x974614, 0, 0.63, 0, 0.16, 1.35)
  for (let j = 0; j < 5; j++) {
    const a = (j * TAU) / 5
    ball(g, 0xff9fbe, 0.445 * Math.sin(a), 1.43 + 0.06 * j, 0.45 * Math.cos(a), 1.24)
  }
  ball(g, 0xffcad3, 0, 2, 0, 1.42)
  return g
}
export function grain(parent, grass) {
  const g = group(parent)
  for (const s of [-1, 0, 1]) {
    const stalk = group(g, s * 0.12, 0, 0)
    stalk.rotation.z = -0.22 * s
    cyl(stalk, 0x84a622, 0, 0.21, 0, 0.028, 0.7)
    if (grass) ball(stalk, 0x62b523, 0, 0.35, 0, 0.17, 0.74, 0.15)
    else
      for (let j = 0; j < 4; j++)
        ball(stalk, j % 2 ? gold : 0xffdb4d, ((j % 2) - 0.5) * 0.064, 0.39 + j * 0.098, 0, 0.121, 0.192, 0.14)
  }
  return g
}
export function landmark(parent, i) {
  if (i === 2 || i === 3 || i === 5) return critter(parent, i).base
  if (i === 4) return grain(parent, false)
  if (i === 7) return hive(parent)
  if (i === 8) return tractor(parent)
  return shop(parent, colors[i])
}
function tractor(parent) {
  const g = group(parent)
  box(g, 0xf05027, 0, 0.55, 0, 0.89, 0.73, 1.56, 0.156)
  box(g, 0x398ac0, 0, 1.12, -0.32, 0.92, 0.79, 0.78, 0.09)
  box(g, 0xf83e1f, 0, 1.53, -0.32, 1.16, 0.13, 1.01)
  for (const side of sides) {
    for (const z of [-0.5, 0.51]) {
      const size = z < 0 ? 0.85 : 0.57
      ball(g, ink, side * 0.5, size / 2, z, 0.33, size, size)
      ball(g, gold, side * 0.64, size / 2, z, 0.16, size * 0.5, size * 0.5)
    }
    ball(g, ivory, side * 0.26, 0.72, 0.759, 0.186)
  }
  return g
}
function goods(p, n) {
  if (n === 6) return loaf(p)
  const g = group(p)
  if (n === 0) grain(g, false).scale.setScalar(0.66)
  else if (n === 1) carrot(g).scale.setScalar(0.77)
  else if (n === 4) {
    ball(g, 0xffdb94, 0, 0, 0, 0.53, 0.49, 0.43)
    cyl(g, 0xffedb5, 0, 0.265, 0, 0.16, 0.17, 0.55)
    ring(g, 0x964322, 0, 0.186, 0, 0.116, 0.032)
    ball(g, 0xfff7dc, 0, -0.013, 0.185, 0.27, 0.25, 0.06)
    for (const d of sides)
      ball(g, 0xc6731f, 0.036 * d, -0.006, 0.217, 0.048, 0.14, 0.026).rotation.z = d * 0.43
  } else if (n === 5 || n === 11) {
    cyl(g, n === 5 ? ivory : gold, 0, 0.024, 0, 0.201, 0.395)
    cyl(g, n === 5 ? 0x4085fa : 0xd54a15, 0, 0.26, 0, 0.17, 0.09)
  } else {
    ball(
      g,
      [0, 0, ivory, ivory, 0xffdf96, 0, 0xe8892f, 0xffaf3d, 0xf7809e, 0xff8299, 0xf52c1a][n],
      0,
      0,
      0,
      0.49,
      n === 2 ? 0.583 : 0.434,
      0.45,
    )
    if (n === 8 || n === 9) ball(g, ivory, 0, 0.16, 0, 0.37, 0.22, 0.37)
    if (n === 3) ring(g, 0xe2c69a, 0, 0, 0, 0.232, 0.021)
  }
  return g
}
function wheatBundle(parent) {
  const bundle = group(parent)
  for (const d of sides) {
    const stalks = grain(bundle, false)
    stalks.position.set(-0.3, 0, d * 0.1)
    stalks.rotation.z = -PI / 2
    stalks.scale.setScalar(0.94)
  }
  cyl(bundle, 0x9cb637, -0.13, 0, 0, 0.18, 0.56).rotation.z = PI / 2
  ring(bundle, 0xbd602d, -0.12, 0, 0, 0.19, 0.048).rotation.y = PI / 2
  return bundle
}
function millDeck(parent, point) {
  const deck = group(parent, point.x, 0, point.z)
  shade(deck, 0, 0, 1.66, 1.22)
  box(deck, 0x965223, 0, 0.07, 0, 1.34, 0.13, 0.92)
  for (let n = -2; n <= 2; n++)
    box(deck, n % 2 ? 0xf3b24d : 0xffc369, n * 0.275, 0.15, 0, 0.268, 0.105, 0.96, 0.024)
  for (const d of sides) box(deck, 0x7242b8, d * 0.52, 0.1, 0.46, 0.13, 0.18, 0.06)
  const sacks = Array.from({ length: 3 }, () => goods(deck, 4))
  const wheat = grain(deck, false)
  wheat.position.set(-0.25, 0.28, -0.16)
  wheat.rotation.z = 0.43
  return (count, working, t) => {
    wheat.position.y = working || !count ? 0.29 : -60
    wheat.rotation.z = (count ? 0.43 : -0.75) + (working ? 0.1 * Math.sin(t * 7) : 0)
    sacks.forEach((sack, n) => {
      const x = n === 2 || count === 1 ? 0 : n === 0 ? 0.32 : -0.32
      sack.position.set(x, n < count ? 0.52 + (n === 2 ? 0.53 : 0) + 0.035 * Math.sin(4 * t + n) : -60, 0.1)
      sack.rotation.z = -x * 0.4
      sack.scale.setScalar(1.24)
    })
  }
}
function constructionPad(parent, i, j, point) {
  const base = group(parent, point.x, 0, point.z)
  const hire = isHire(i, j)
  shade(base, 0, 0, 1.96, 1.7)
  if (hire) {
    cyl(base, 0x854020, 0, 0.06, 0, 0.76, 0.12)
    cyl(base, 0xffcb43, 0, 0.14, 0, 0.73, 0.11)
    cyl(base, 0x63ac42, 0, 0.2, 0, 0.65, 0.045)
    ring(base, ivory, 0, 0.23, 0, 0.59, 0.024)
  } else {
    box(base, 0x8c4a26, 0, 0.08, 0, 1.5, 0.16, 1.31, 0.08)
    box(base, 0xffc33e, 0, 0.16, 0, 1.46, 0.12, 1.28, 0.06)
    box(base, 0x179694, 0, 0.22, 0, 1.32, 0.06, 1.14, 0.03)
    for (const d of sides) {
      for (let n = -2; n <= 2; n++) box(base, ivory, 0.23 * n, 0.254, d * 0.46, 0.146, 0.018, 0.042)
      for (let n = -1; n <= 1; n++) box(base, ivory, d * 0.55, 0.254, n * 0.24, 0.042, 0.018, 0.156)
    }
  }
  const item = group(base)
  if (hire) workCap(item).rotation.x = -0.26
  else if (storagePad(i, j)) {
    cyl(item, 0xa55521, 0, -0.15, 0, 0.36, 0.32, 1.32)
    ring(item, 0xffc450, 0, 0, 0, 0.45, 0.06)
    for (const n of [-1, 0, 1])
      ball(item, i !== 3 ? ivory : 0xeb6b24, n * 0.24, 0.08, 0, 0.27, i !== 3 ? 0.4 : 0.28, 0.28)
  } else if (cowSlot[i] >= 0 && j === cowSlot[i] + 2) {
    const calf = critter(item, 5)
    calf.base.scale.setScalar(0.82)
    calf.base.position.y = -0.38
    calf.base.rotation.y = -0.6
  } else if ((i === 4 || i === 6) && j === 1) {
    grain(item, false).position.y = -0.24
  } else if ((i === 3 && j === 0) || j === henSlot[i]) {
    const miniature = critter(item, i === 3 ? 3 : 2)
    miniature.base.scale.setScalar(0.78)
    miniature.base.position.y = -0.38
  } else if (i === 3 && j === 1) {
    grain(item, true).scale.setScalar(0.76)
    item.rotation.x = 0.36
  } else if (i === 3 && j === 2) {
    for (const d of sides) {
      const blade = group(item, 0, 0, d * 0.036)
      blade.rotation.z = d * 0.48
      ring(blade, 0xfe5243, 0, -0.36, 0, 0.139, 0.065).rotation.x = PI / 2
      box(blade, 0xd3f4ff, 0, 0.14, 0, 0.135, 0.79, 0.084)
    }
    ball(item, gold, 0, 0, 0.098, 0.167)
    item.rotation.x = -0.46
  } else if (i === 7) hive(item).scale.setScalar(0.68)
  else {
    const hammer = group(item)
    hammer.rotation.z = -0.65
    cyl(hammer, 0xae5020, 0, -0.035, 0, 0.083, 0.82)
    cyl(hammer, 0xffb03a, 0, -0.33, 0, 0.107, 0.24)
    box(hammer, 0x526181, 0, 0.28, 0, 0.73, 0.31, 0.32, 0.07)
    for (const d of sides) box(hammer, 0xb6d5e6, d * 0.335, 0.28, 0, 0.144, 0.35, 0.36, 0.065)
    box(hammer, gold, 0, 0.28, 0, 0.2, 0.34, 0.35, 0.04)
  }
  return (s, t, player) => {
    const owned = s.upgrades[j] >= upgrades[i][j][1]
    base.position.y = owned && !hire ? -60 : 0
    item.position.y =
      player && nearSite(player, point, 650) ? -60 : (i === 7 ? 0.31 : 0.74) + 0.05 * Math.sin(t * 3 + j)
    item.rotation.y = 0.35 * Math.sin(t * 2 + j)
  }
}
export function landscape(root, i, plots) {
  for (const { a, b, sections } of penFences(i)) fence(root, a.x, a.z, b.x, b.z, sections)
  const scene = i === 2 || i === 3 ? penScene(root, plots, grain, critter, i) : workshops(root, i, plots)
  const pads = buildSites[i].map((p, j) => constructionPad(root, i, j, p))
  const update = scene.update
  scene.update = (s, t, now, dt, player) => {
    update(s, t, now, dt, player)
    for (const pad of pads) pad(s, t, player)
  }
  return scene
}
function workshops(root, i, plots) {
  const g = group(root)
  const tick = []
  const crew = []
  const here = (o, x, z, size = 1) => {
    o.position.set(x, 0, z)
    o.scale.setScalar(size)
    return o
  }
  const show = (o, visible) => {
    const scale = o.scale.x
    tick.push((s) => o.scale.setScalar(visible(s) ? scale : 0.001))
  }
  const palette = colors[i]
  for (const side of sides)
    for (let j = 0; j < 5; j++) {
      const f = group(g, side * (3.28 + Math.sin(j) * 0.42), 0, j * 1.17 - 3.85)
      ball(f, palette, 0, 0.24, 0, 0.22)
      for (let a = 0; a < 6; a++)
        ball(f, ivory, 0.16 * Math.cos(a * 1.047), 0.2, 0.16 * Math.sin(a * 1.047), 0.177, 0.14, 0.177)
    }
  const plants = plots.flatMap((p, j) => {
    if (i === 7) {
      if (cropAt(i, j) < 0) return []
      const tree = appleTree(g, p.x, p.z)
      tree.position.y = 0.53
      tree.scale.setScalar(0.75)
      const apples = group(tree)
      for (const side of sides) {
        const apple = goods(apples, 10)
        apple.position.set(side * 0.54, 1.62, 0.88)
      }
      return { o: apples, j }
    }
    const crop = cropAt(i, j) === 1 ? carrot(g) : grain(g, false)
    crop.position.set(p.x, 0.676, p.z)
    return { o: crop, j }
  })
  tick.push((s, t, now) =>
    plants.forEach(({ o, j }) => {
      const left = plotEnd(s, j) - now
      const double = (i === 4 || i === 6) && s.upgrades[1]
      o.scale.setScalar(left > 0 ? Math.max(0.035, 0.48 - left * 0.022) : double ? 1.35 : 1)
      o.rotation.z = 0.12 * Math.sin(t * 2.3 + j)
    }),
  )
  if (henSlot[i] >= 0) {
    const food = feedTrough(g, grain, false, station(i, 1))
    const beds = nestBeds(g, mixedNests)
    const basket = group(g, eggBin.x, 0, eggBin.z)
    basket.scale.setScalar(0.58)
    const fill = produceBasket(basket, false, { x: 0, z: 0 })
    const hens = Array.from({ length: 5 }, () => critter(g, 2))
    tick.push((s, t, now) => {
      const pen = mixedAt(s, i, now)
      fill(pen.stored, t, pen.basket || pen.stored)
      food.forEach((o, k) => o.scale.setScalar(k < pen.feed ? 0.85 : 0.001))
      beds.forEach((o, k) => {
        o.parent.scale.setScalar(k < pen.nests ? 0.76 : 0.001)
        o.scale.setScalar(pen.eggs & (1 << k) ? 1.35 : 0.001)
      })
      hens.forEach((a, j) => {
        const walkTime = t * henPace
        const phase = walkTime * 0.96 + j * 2.39
        a.base.scale.setScalar(j < pen.hens ? 0.62 : 0.001)
        a.base.position.set(-2.01 + Math.sin(phase) * 1.13, 0, -1.02 + Math.cos(phase * 1.3) * 0.45)
        a.base.rotation.y = pen.feed ? -2.16 : 0.48 + 0.65 * Math.cos(phase)
        a.pose(walkTime + 0.53 * j, !!pen.feed)
      })
    })
  }
  if ([5, 6, 9].includes(i)) {
    function pasture({ x, z, size }, angle, rate, offset) {
      const patch = grazingPatch(g, x, z, angle)
      patch.scale.setScalar(size)
      const cow = critter(patch, 5)
      tick.push((s, t) => cow.pose(t * rate + offset))
      return patch
    }
    pasture(dairyCow, -1.02, 1, i - 5)
    show(pasture(secondCow, -1.12, 0.91, 6.4), (s) => dairy(s, i).second)
    for (let n = 0; n < 3; n++) {
      const can = goods(g, 5)
      can.position.set(1.48 + 0.38 * n, 0.22, -1.76)
      can.scale.setScalar(0.79)
      show(can, (s) => s.upgrades[cowSlot[i]] >= n)
    }
  }
  if ([4, 6, 8, 9].includes(i)) {
    const mills = i === 4 ? group(g, 2.2, 0, -4.58) : group(g, 1.23, 0, -6.32)
    mills.scale.setScalar(0.565)
    const rotor = windmill(mills, 0, 0)
    if (i === 4) {
      const second = here(group(g), 2.94, -2.32, 0.43)
      const blades = windmill(second, 0, 0)
      show(second, (s) => s.upgrades[0])
      const mainDeck = millDeck(g, station(i, 2))
      const extension = group(g)
      const secondDeck = millDeck(extension, buildSites[i][0])
      show(extension, (s) => s.upgrades[0])
      tick.push((s, t, now, dt) => {
        const { ready, batch } = millAt(s, now)
        const split = s.upgrades[0] ? Math.ceil(ready / 2) : 0
        mainDeck(ready - split, batch > 0, t)
        secondDeck(split, batch > 1, t)
        rotor.rotation.z -= dt * (batch ? 2.45 : 0.33)
        blades.rotation.z -= dt * (batch > 1 ? 2.85 : 0.33)
      })
    } else {
      const deck = millDeck(g, station(i, 2))
      tick.push((s, t, now, dt) => {
        const batch = s.jobs[1] & 15
        const working = batch && s.ready[2] > now
        deck(working ? 0 : batch, !!working, t)
        rotor.rotation.z -= dt * (working ? 2.45 : 0.33)
      })
    }
  }
  if (i === 7) {
    for (let j = 0; j < 6; j++) {
      const { x, z } = buildSites[i][j]
      if (prime.includes(j)) appleTree(g, x - 0.67, z - 0.76).scale.setScalar(0.46)
      const h = here(hive(g), x, z)
      show(h, (s) => !!(s.site & (1 << j)))
    }
    here(hive(g), -2.75, 3.64)
    for (let j = 0; j < 10; j++) {
      const bee = group(g)
      ball(bee, gold, 0, 0, 0, 0.23, 0.17, 0.185)
      ball(bee, ink, 0.056, 0, 0, 0.139, 0.18, 0.193)
      for (const d of sides) ball(bee, ivory, 0, 0.076, d * 0.087, 0.13, 0.08, 0.17)
      tick.push((s, t) =>
        bee.position.set(
          -2.29 + 1.52 * Math.sin(t + j),
          1.18 + 0.35 * Math.cos(t * 4 + j),
          0.71 + 1.42 * Math.cos(t * 1.4 + j),
        ),
      )
    }
  }
  if ([6, 8, 9].includes(i)) tick.push(oven(g, station(i, 4), i === 9))
  if (i === 8) {
    for (let j = 0; j < 5; j++) {
      const worker = beaver(g, j)
      worker.base.scale.setScalar(0.53)
      const x = -1.84 + j * 0.62
      const ends = [
        { x, z: -4.5 },
        { x, z: 2.5 },
      ]
      const rest = { x, z: -0.05 }
      const h = {
        x,
        z: -1 + Math.sin(j) * 3.5,
        angle: 0,
        walk: 0,
        phase: 0,
        radius: 0.82,
        side: Number(Math.cos(j) > 0),
      }
      tick.push((s, t, now, dt, player) => {
        if (!onShift(s, j, now)) {
          crew[j] = null
          worker.base.position.y = -60
          return
        }
        crew[j] = h
        const busy = s.flags & (1 << j)
        h.walk = 0
        if (walkWorker(h, dt, 3.8, busy ? ends[h.side] : rest, player, penFences(i)) && busy)
          h.side = 1 - h.side
        worker.animate(t, { ...h, received: busy ? 2 : 0 })
      })
    }
  }
  if (i === 9) {
    here(hive(g), -3.65, 1.85)
    for (const [j, [x, z]] of festivalStalls.entries()) {
      const stall = here(shop(g, [0x45b2fd, gold, 0xda50c8][j]), x, z, 0.72)
      goods(stall, [5, 6, 11][j]).position.set(0, 1.22, 0)
      let sales,
        completedAt = -10
      tick.push((s, t) => {
        if (sales !== undefined && sales !== s.stalls[j + 1]) completedAt = t
        sales = s.stalls[j + 1]
      })
      for (let n = 0; n < 2; n++) {
        // Dairy, bakery and honey reuse the first two regulars from their home queues.
        const b = shopper(g, n, 5 + j)
        b.base.scale.setScalar(0.53)
        tick.push((s, t) => {
          const first = (sales + n) % 2 === 0
          const progress = Math.min(1, (t - completedAt) / 1.2)
          const turn = Math.sin(progress * PI)
          b.animate(t, {
            x: x + 0.28 + (first ? 1 - progress : progress) * 0.72,
            z: z + 0.7 + (first ? 0 : turn * 0.6),
            angle: -0.46 + (first ? 0 : turn * 1.8),
            hop: Math.abs(Math.sin(progress * 3 * PI)),
            happy: first ? 0 : turn,
            received: 0,
          })
        })
      }
    }
    for (let j = 0; j < 19; j++) {
      const y = 3.63 - 0.9 * Math.sin((PI * j) / 18)
      const x = j * 0.48 - 4.32
      cyl(g, [0xff5151, 0xffcf2a, 0x25c9ed][j % 3], x, y, -4.16, 0.19, 0.39, 0.07, 5).rotation.x = PI
      if (j) ball(g, ivory, x - 0.24, y + 0.19, -4.16, 0.55, 0.041, 0.045)
    }
  }
  // Visible stock on the counter and finished batches at their source.
  const table = group(g, counter.x, 0, counter.z)
  table.rotation.y = counter.angle
  for (const id of [[], [], [], [], [4], [5, 1, 2], [6, 7, 8, 9], [10, 11], [6, 2], [1]][i]) {
    const display = group(table)
    for (const sign of sides) {
      const o = goods(display, id)
      o.position.set(sign * 0.76, 1.32, 0.35)
    }
    show(display, (s) => orderFor(i, s)[0][0] === id)
  }
  if (i !== 4)
    for (const [op, items] of [
      [3, [5]],
      [4, [6, 7, 8, 9]],
      [5, [11]],
    ]) {
      const slot = Math.min(4, op)
      const p = station(i, op)
      for (const id of items) {
        const batch = goods(g, id)
        tick.push((s, t, now) => {
          const ready = s.jobs[slot - 1] >> 4 === id && s.ready[slot] <= now
          batch.position.set(p.x, ready ? 0.39 + 0.08 * Math.sin(4 * t) : -60, p.z)
        })
      }
    }
  const helper = helperSlot[i] >= 0 ? beaver(g, i, false, () => {}) : null
  const load = helper ? Array.from({ length: 12 }, (_, id) => goods(helper.landing, id)) : []
  if (helper) helper.base.position.y = -60
  const goodsInFlight = i === 4 ? [0, 4] : [0, 1, 10, 2, 4, 5, 6, 7, 8, 9, 11]
  const moving = Array.from({ length: 6 }, () => ({
    models: goodsInFlight.map((id) => goods(g, id)),
    age: 1,
  }))

  let cursor = 0
  tick.push((s, t, now, dt, player) => {
    for (const f of moving) {
      for (const o of f.models) o.position.y = -60
      if (!player || f.age >= 1) {
        f.age = 1
        continue
      }
      f.age = Math.min(1, f.age + dt * 2.7)
      if (f.age < 0) continue
      const u = f.outgoing ? 1 - f.age : f.age
      const o = f.models[f.which]
      o.position.set(
        f.x + (player.x - f.x) * u,
        f.y + 0.88 * Math.sin(PI * u) + u * (1.45 - f.y),
        f.z + (player.z - f.z) * u,
      )
      o.rotation.z = f.which === 1 && i === 4 ? Math.sin(PI * u) * 0.4 : -u * 1.5
    }
  })
  // The visible stack samples the most recently handled stock.
  const cargo = Array.from({ length: 5 }, () =>
    Array.from({ length: 12 }, (_, k) => (i === 4 && k === 0 ? wheatBundle(g) : goods(g, k))),
  )
  return {
    g,
    crew,
    drawStaff([hand], s, t) {
      if (!helper) return
      if (!hand) {
        helper.base.position.y = -60
        return
      }
      helper.base.scale.setScalar(0.75)
      const id = s.assistant.stock.findLastIndex((n) => n > 0)
      load.forEach((o, k) => o.scale.setScalar(k === id ? 0.86 : 0.001))
      helper.animate(t, hand)
    },
    update(s, t, now, dt, player) {
      for (const step of tick) step(s, t, now, dt, player)
    },
    changed(old, s, job) {
      if (job.zone !== undefined) return
      if (i !== 4 && ![0, 6, 8, 9, 10, 11].includes(job.op)) {
        for (const [which, id] of goodsInFlight.entries()) {
          const delta = s.stock[id] - old.stock[id]
          const p =
            job.op === 12
              ? mixedNests[job.arg]
              : job.op === 13
                ? eggBin
                : job.op === 7
                  ? job
                  : station(i, job.op)
          for (let k = 0; k < Math.min(4, Math.abs(delta)); k++)
            Object.assign(moving[cursor++ % moving.length], {
              which,
              age: -0.2 * k,
              outgoing: delta < 0,
              x: p.x,
              y: 0.62,
              z: p.z,
            })
        }
      }
      for (const j of job.indices ?? []) {
        const f = moving[cursor++ % moving.length]
        Object.assign(f, {
          x: plots[j].x,
          z: plots[j].z,
          y: 1,
          outgoing: false,
          age: 0,
          which: goodsInFlight.indexOf(cropAt(i, j)),
        })
      }
      if (i === 4 && (job.op === 2 || job.op === 7)) {
        const second = nearSite(job, buildSites[i][0], 760)
        const point = second ? buildSites[i][0] : station(i, 2)
        const animate = (n, which, outgoing, x, y, z) => {
          for (let k = 0; k < Math.min(n, 3); k++) {
            const f = moving[cursor++ % moving.length]
            Object.assign(f, { x, y, z, which, outgoing, age: -0.22 * k })
          }
        }
        if (job.op === 2) {
          animate(s.stock[4] - old.stock[4], 1, false, point.x, 0.52, point.z)
          animate(old.stock[0] - s.stock[0], 0, true, second ? 2.94 : 2.2, 0.55, second ? -1.78 : -3.88)
        } else animate(old.stock[4] - s.stock[4], 1, true, counter.x - 0.44, 1.34, counter.z + 0.52)
      }
    },
    clearStack() {
      for (const variants of cargo) for (const o of variants) o.position.y = -60
    },
    stack(links, items) {
      cargo.forEach((variants, j) =>
        variants.forEach((o, k) => {
          if (items[j] !== k) o.position.y = -60
          else {
            o.position.copy(links[j].position)
            o.rotation.z = links[j].tilt
          }
        }),
      )
    },
  }
}
