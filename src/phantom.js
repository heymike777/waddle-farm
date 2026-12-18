import { LatheGeometry, Vector2, Vector3 } from 'three'
import { accessory, dress } from './accessories.js'
import { ball, box, geometry, group, lathe, line, part, shade } from './toys.js'

const violet = 0x9762fa
const ink = 0x241350
const sides = [-1, 1]

function cloak() {
  // The scallops wrap around the whole hem, including the underside seen on a jump.
  const profile = [
    [0, -0.61],
    [0.34, -0.65],
    [0.52, -0.743],
    [0.603, -0.798],
    [0.664, -0.808],
    [0.708, -0.762],
    [0.715, -0.683],
    [0.674, -0.537],
    [0.636, -0.358],
    [0.632, -0.15],
    [0.663, 0.091],
    [0.681, 0.281],
    [0.667, 0.421],
    [0.624, 0.559],
    [0.546, 0.683],
    [0.438, 0.784],
    [0.303, 0.861],
    [0.156, 0.913],
    [0, 0.93],
  ]
  const mesh = new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    64,
  )
  const v = mesh.attributes.position
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i)
    const wave = Math.max(0, -y) ** 3 * Math.hypot(x, z) * Math.cos(8 * Math.atan2(x, z))
    v.setXYZ(i, x * (1 + 0.092 * wave), y - 0.296 * wave, z * 0.909 * (1 + 0.092 * wave))
  }
  mesh.computeVertexNormals()
  // LatheGeometry duplicates the first meridian. Blend its normals after bending the hem.
  const normals = mesh.attributes.normal
  for (let i = 0; i < profile.length; i++) {
    const last = normals.count - profile.length + i
    const n = new Vector3().fromBufferAttribute(normals, i)
    n.add(new Vector3().fromBufferAttribute(normals, last)).normalize()
    normals.setXYZ(i, n.x, n.y, n.z)
    normals.setXYZ(last, n.x, n.y, n.z)
  }
  return mesh
}

function twinkle(p, color, x, y, z, size) {
  const star = group(p, x, y, z)
  for (const a of [0, Math.PI / 2]) {
    const ray = ball(star, color, 0, 0, 0, size * 0.29, size, size * 0.24)
    ray.rotation.z = a
    ray.finish = 'aether'
  }
  return star
}

function wisps(parent) {
  // Leave motes at their emission point in world space so they trail around corners.
  const motes = Array.from({ length: 10 }, (_, i) => ({
    star: twinkle(parent, i % 2 ? 0x86fdff : 0xe7beff, 0, 0, 0, 0.146),
    cycle: -1,
  }))
  return (t, base, motion) => {
    motes.forEach((m, i) => {
      const cycle = t * 1.72 + i / motes.length
      const u = cycle % 1
      if (m.cycle !== Math.floor(cycle)) {
        m.cycle = Math.floor(cycle)
        m.star.position.copy(base.position)
        m.star.position.x += 0.39 * Math.sin(i * 2.4)
        m.star.position.z += 0.34 * Math.cos(i * 2.4)
        m.star.position.y += 0.36
        m.strength = 0.49 + 0.68 * motion
      }
      m.star.scale.setScalar(Math.max(0.001, m.strength * Math.sin(Math.PI * u)))
      m.star.rotation.set(-0.6, 0, u * 1.57)
    })
  }
}

export function phantom(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  const shadow = shade(base, 0, 0, 2.4, 1.56, 0.014, 0.45)
  part(body, geometry('phantomCloak', cloak), violet, 0, 1.39, 0).finish = 'nightfall'
  const head = group(body, 0, 1.675, 0)
  head.rotation.x = -0.345
  const eyes = []
  const bare = !look.hats || look.hats === 'none'
  for (const s of sides) {
    const eye = group(head, s * 0.269, 0.012, 0.569)
    eye.rotation.y = 0.402 * s
    eyes.push(eye)
    ball(eye, ink, 0, 0, 0, 0.211, 0.299, 0.081)
    twinkle(eye, 0xfffcf4, -0.014, 0.042, 0.044, 0.126)
    ball(eye, 0x82feff, 0.023, -0.082, 0.031, 0.048).finish = 'aether'
    const blush = ball(head, 0xff87cb, s * 0.4, -0.162, 0.491, 0.162, 0.076, 0.044)
    blush.rotation.y = 0.625 * s
    if (bare) {
      const flame = lathe(head, 0xa37aff, s * 0.367, 0.39, -0.017, [
        [0, -0.116],
        [0.16, -0.053],
        [0.175, 0.055],
        [0.143, 0.161],
        [0.079, 0.282],
        [0.046, 0.381],
        [0, 0.417],
      ])
      flame.rotation.z = -s * 0.474
      flame.scale.z = 0.731
      flame.finish = 'nightfall'
    }
  }
  if (bare) {
    const gem = group(head, 0, 0.36, 0.509)
    gem.rotation.x = -0.575
    box(gem, 0xffbd30, 0, 0, 0, 0.193, 0.193, 0.061, 0.028).rotation.z = Math.PI / 4
    twinkle(gem, 0xffffbf, 0, 0, 0.04, 0.176)
  }
  const smile = group(head, 0, -0.14, 0.636)
  line(
    smile,
    ink,
    [
      [-0.123, 0.013, -0.009],
      [0, -0.044, 0],
      [0.123, 0.013, -0.009],
    ],
    0.018,
  )
  for (const s of sides) {
    const fang = lathe(smile, 0xffffff, s * 0.08, -0.028, 0.002, [
      [0, -0.059],
      [0.018, -0.04],
      [0.032, 0.009],
      [0, 0.017],
    ])
    fang.rotation.z = -0.13 * s
  }
  const arms = sides.map((s) => {
    const shoulder = group(body, s * 0.657, 1.216, 0.123)
    ball(shoulder, 0xad83ff, s * 0.046, -0.104, 0.102, 0.382, 0.547, 0.424)
    for (const j of [-1, 0, 1])
      ball(shoulder, 0xd1adff, j * 0.087, -0.301, 0.21 - 0.036 * Math.abs(j), 0.156, 0.201, 0.188)
    return { shoulder }
  })
  const rack = group(body, 0, 1.714, -0.932)
  const harness = group(body, 0, 1.118, -0.751)
  harness.scale.setScalar(0.91)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'phantom')
  const trail = wisps(parent)
  return {
    base,
    root,
    arms,
    rack,
    harness,
    animate(t, phase, motion, jump, turn) {
      const bob = Math.sin(t * 3.54)
      const lean = 0.139 * motion + 0.018 * Math.sin(t * 2.3)
      const bank = -0.18 * turn + 0.043 * Math.sin(t * 2.8)
      body.position.set(1.38 * bank, 0.086 * bob + jump + 0.06 * motion, -1.38 * lean)
      body.rotation.set(lean, 0.065 * Math.sin(t * 1.8), bank, 'YXZ')
      shadow.scale.x = 2.35 - 0.13 * bob - 0.74 * jump
      shadow.scale.y = shadow.scale.x * 0.68
      const blink = 1 - 0.93 * Math.max(0, Math.cos(t * 2.21 + 1.6)) ** 410
      for (const eye of eyes) eye.scale.y = blink
      for (const [i, s] of sides.entries()) {
        arms[i].shoulder.rotation.set(
          -0.44 + 0.16 * Math.sin(t * 3 + s) - motion * 0.51,
          0,
          s * (0.63 + 0.26 * bob + 2.6 * jump),
          'ZXY',
        )
      }
      trail(t, base, motion)
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
