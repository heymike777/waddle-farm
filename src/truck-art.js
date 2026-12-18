import { Group } from 'three'
import { group, bake, box, ball, cyl, shade, PI } from './toys.js'
import { flower, tree } from './farm.js'
import { goods } from './chapter-art.js'
import { potato } from './animals.js'
import { dock, truckGoods } from './truck.js'

const teal = 0x00b8a9,
  navy = 0x174567,
  cream = 0xfff0c4,
  gold = 0xffb52b,
  red = 0xf34a28
const sides = [-1, 1]
export function truckModel(parent) {
  const g = group(parent)
  const wheels = [],
    cargo = []
  shade(g, 0, 0, 6.6, 3.8)
  box(g, navy, 0, 0.61, 0, 4.87, 0.39, 1.77, 0.16)
  box(g, teal, 1.41, 1.29, 0, 1.92, 1.36, 2.01, 0.26)
  box(g, cream, 1.25, 2.08, 0, 1.55, 1.37, 1.92, 0.24)
  box(g, 0x29618a, 1.28, 2.17, 0, 1.6, 0.91, 1.966, 0.18)
  box(g, teal, 1.2, 2.75, 0, 1.83, 0.24, 2.1, 0.11)
  box(g, teal, 1.99, 1.6, 0, 1.04, 0.42, 2.01, 0.17)
  box(g, cream, 2.48, 0.77, 0, 0.27, 0.25, 2.13, 0.1)
  box(g, navy, 2.395, 1.14, 0, 0.12, 0.48, 0.92)
  for (let i = 0; i < 3; i++) box(g, cream, 2.47, 1 + i * 0.142, 0, 0.06, 0.05, 0.79)
  for (const s of sides) {
    ball(g, 0xffef99, 2.39, 1.24, s * 0.705, 0.29, 0.37, 0.37)
    box(g, cream, 1.82, 2.17, s * 0.946, 0.12, 1.01, 0.13)
    box(g, navy, 1.88, 2.06, s * 1.1, 0.28, 0.45, 0.18, 0.08)
    box(g, cream, 0.86, 1.59, s * 1.012, 0.29, 0.08, 0.08)
    box(g, gold, 1.26, 1.27, s * 1.026, 0.38, 0.38, 0.066).rotation.z = PI / 4
    for (const x of [-1.57, 1.56]) {
      const hub = group(g, x, 0.55, s * 0.937)
      wheels.push(hub)
      cyl(hub, 0x302438, 0, 0, 0, 0.53, 0.355).rotation.x = PI / 2
      cyl(hub, cream, 0, 0, s * 0.188, 0.335, 0.04).rotation.x = PI / 2
      cyl(hub, red, 0, 0, s * 0.22, 0.214, 0.06).rotation.x = PI / 2
      for (let k = 0; k < 4; k++)
        ball(hub, gold, 0.135 * Math.sin((k * PI) / 2), 0.135 * Math.cos((k * PI) / 2), s * 0.26, 0.066)
    }
    for (let i = 0; i < 3; i++)
      box(g, i === 2 ? 0xffba57 : 0xd68130, -1.03, 1.04 + 0.242 * i, s * 0.94, 2.82, 0.219, 0.098)
    for (const x of [-2.26, -1.03, 0.22]) {
      box(g, 0x9e4b21, x, 1.28, s * 1.01, 0.167, 0.83, 0.089)
      for (const y of [1.01, 1.52]) ball(g, gold, x, y, s * 1.055, 0.087)
    }
    ball(g, red, -2.445, 0.75, s * 0.75, 0.122, 0.22, 0.24)
  }
  box(g, cream, -1.03, 0.9, 0, 2.91, 0.158, 2.048)
  for (let i = 0; i < 3; i++) box(g, 0xe68c37, -2.39, 1.04 + 0.242 * i, 0, 0.12, 0.219, 1.87)
  for (let j = 0; j < 6; j++) {
    const crate = group(g, -1.86 + (j % 3) * 0.84, 1.22, j < 3 ? -0.413 : 0.413)
    box(crate, 0xffc859, 0, 0.245, 0, 0.81, 0.82, 0.795, 0.08)
    for (const s of sides) box(crate, 0xc26c2b, 0, 0.29, s * 0.4, 0.116, 0.84, 0.025)
    box(crate, red, 0, 0.64, 0, 0.12, 0.05, 0.81)
    for (let k = 0; k < 3; k++) {
      const fruit = ball(
        crate,
        [0xed4224, 0xff9121, 0x8bc52f][j % 3],
        (k - 1) * 0.231,
        0.672,
        0.125 * (k % 2),
        0.31,
      )
      ball(fruit, 0x399339, 0.06, 0.146, 0, 0.172, 0.12, 0.078)
    }
    cargo.push(crate)
  }
  return { g, cargo, wheels }
}

function roadside(parent) {
  // A short extension from the Gear Workshop opens onto the quay.
  const base = group(parent, dock.x, 0, 0)
  box(base, 0xcf8647, 0, -0.24, 0, 8.35, 0.61, 8.62, 0.28)
  box(base, 0xb4e549, 0, 0.054, 0, 8.22, 0.19, 8.48)
  box(base, 0xffcf86, 0, 0.131, 1.74, 7.63, 0.085, 3.64)
  for (let j = 0; j < 8; j++) {
    const x = -5.15 + j * 0.305
    box(base, j % 2 ? 0xffb35d : 0xf39b43, x, 0.102, 0.34, 0.3, 0.19, 2.54)
    for (const d of sides) cyl(base, 0x9e5025, x, 0.199, 0.34 + d * 1.065, 0.033, 0.015)
  }
  for (const s of sides) {
    for (const x of [-4.94, -3.22]) {
      cyl(base, 0x98491e, x, 0.45, 0.34 + s * 1.22, 0.105, 0.94)
      cyl(base, cream, x, 0.94, 0.34 + s * 1.22, 0.116, 0.11)
    }
    box(base, 0xffbc56, -4.08, 0.64, 0.34 + s * 1.22, 1.72, 0.126, 0.118)
  }
  box(base, 0xa47856, 8, -0.01, -1.62, 23.36, 0.282, 3.02)
  box(base, 0x716985, 8, 0.164, -1.62, 23.27, 0.048, 2.98)
  for (const d of sides) {
    box(base, cream, 8, 0.192, -1.62 + d * 1.29, 23, 0.02, 0.061)
    for (let i = 0; i < 27; i++)
      box(base, i % 2 ? cream : red, -3.33 + i * 0.859, 0.22, -1.62 + d * 1.54, 0.858, 0.139, 0.161)
  }
  for (let i = 0; i < 13; i++) box(base, cream, -3.1 + i * 1.848, 0.193, -1.62, 1.01, 0.014, 0.091)
  tree(base, -2.92, -3.45, 0.68)
  tree(base, 2.98, -3.67, 0.59)
  for (const s of sides) {
    for (let j = 0; j < 4; j++) flower(base, s * (1.55 + j * 0.53), 3.62 + 0.2 * Math.sin(j), 0.92)
    box(base, 0xac4c20, s * 2.9, 0.75, 2.95, 0.162, 1.13, 0.155)
    box(base, 0xffb62a, s * 2.9, 1.31, 2.95, 0.52, 0.52, 0.112).rotation.z = PI / 4
    box(base, 0xffffff, s * 2.9, 1.31, 3.022, 0.31, 0.31, 0.05).rotation.z = PI / 4
  }
  const pad = group(parent, dock.x, 0.19, dock.z)
  shade(pad, 0, 0, 3.33, 2.63)
  box(pad, 0x4c339b, 0, 0.018, 0, 2.42, 0.062, 1.91)
  box(pad, 0x9264ef, 0, 0.055, 0, 2.34, 0.04, 1.82)
  for (const d of sides) {
    for (let i = -3; i <= 3; i++) box(pad, cream, i * 0.303, 0.083, d * 0.789, 0.203, 0.018, 0.052)
    for (let i = -2; i <= 2; i++) box(pad, cream, d * 1.034, 0.083, i * 0.293, 0.052, 0.018, 0.19)
    for (let i = 0; i < 2; i++)
      box(pad, cream, d * 0.2, 0.084, -0.32 + i * 0.448, 0.6, 0.019, 0.136).rotation.y = -d * 0.625
  }
}

export function freight(scene) {
  const district = group(scene),
    terrain = new Group(),
    actors = new Group()
  roadside(terrain)
  bake(terrain, district)
  const rig = truckModel(actors)
  rig.g.position.set(dock.x, 0.19, -1.63)
  const loads = truckGoods.map((id) => (id === 12 ? potato(actors) : goods(actors, id)))
  const sync = bake(actors, district, true)
  let previous,
    wasVisible = false,
    leavingUntil = 0,
    arriving = 0,
    departing,
    flying = [],
    start = 0
  return {
    parked(time) {
      return time >= arriving + 1.44 && departing === undefined
    },
    drop(time, items) {
      start = time
      flying = items
    },
    draw(visible, time, trip) {
      district.visible = visible
      if (!visible) {
        wasVisible = false
        return
      }
      if (previous !== trip.day) {
        // Finish the old run first when watching the dock at midnight.
        leavingUntil = wasVisible && departing === undefined ? time + 1.7 : time
        arriving = leavingUntil
        previous = trip.day
        departing = trip.full ? time - 5 : undefined
      }
      wasVisible = true
      if (time < leavingUntil) {
        const x = 5 * (time - leavingUntil + 1.7) ** 2
        rig.g.position.x = dock.x + x
        for (const hub of rig.wheels) hub.rotation.z = -x / 0.53
        for (const load of loads) load.position.y = -60
        sync()
        return
      }
      if (trip.full && departing === undefined) departing = time + 1.6
      const x =
        departing === undefined
          ? 10 * Math.max(0, 1 - (time - arriving) / 1.44) ** 2
          : Math.min(20, 4 * Math.max(0, time - departing) ** 2)
      rig.g.position.x = dock.x + x
      rig.g.position.y = x >= 20 ? -60 : 0.19
      for (const hub of rig.wheels) hub.rotation.z = -x / 0.53
      const fraction = trip.loaded.reduce((a, b) => a + b, 0) / trip.limits.reduce((a, b) => a + b, 0)
      rig.cargo.forEach((c, i) => c.scale.setScalar(i < Math.ceil(fraction * 6) ? 1 : 0.001))
      loads.forEach((o, i) => {
        const seq = flying.indexOf(i)
        const u = (time - start - seq * 0.084) / 0.68
        if (seq < 0 || u < 0 || u > 1) {
          o.position.y = -60
          return
        }
        o.position.set(
          dock.x - (0.68 + (i % 3) * 0.45) * u,
          1.65 + u * 0.44 + Math.sin(PI * u) * 2.04,
          dock.z - (dock.z + 1.63) * u,
        )
        o.rotation.z = u * 5
      })
      sync()
    },
  }
}
