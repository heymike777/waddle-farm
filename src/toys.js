import { fieldBatch, updateActors } from './field-render.js'
import { surface } from './surfaces.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export const PI = Math.PI,
  TAU = 2 * PI
export const group = (parent, x = 0, y = 0, z = 0) => {
  const o = new T.Group()
  o.position.set(x, y, z)
  parent.add(o)
  return o
}
const shapes = new Map()
const shared = new WeakSet()
export function disposeModel(graphics) {
  graphics.removeFromParent()
  const materials = new Set()
  for (const mesh of graphics.children) {
    if (mesh.isSkinnedMesh) mesh.skeleton.dispose()
    else mesh.dispose()
    materials.add(mesh.material)
    if (!shared.has(mesh.geometry)) mesh.geometry.dispose()
  }
  for (const material of materials) material.dispose()
}
export function geometry(key, make) {
  if (!shapes.has(key)) shapes.set(key, make())
  shared.add(shapes.get(key))
  return shapes.get(key)
}
export function part(p, g, c, x, y, z, w = 1, h = 1, d = 1) {
  const o = group(p, x, y, z)
  o.scale.set(w, h, d)
  o.shape = g
  o.tint = new T.Color(c)
  return o
}
export function ball(p, c, x, y, z, w, h = w, d = w) {
  const n = w < 0.108 ? 8 : w < 0.16 ? 10 : w < 0.46 ? 16 : w > 0.84 && h > 0.87 ? 24 : 20
  return part(
    p,
    geometry('ball' + n, () => new T.SphereGeometry(0.5, n, Math.ceil(n * 0.7))),
    c,
    x,
    y,
    z,
    w,
    h,
    d,
  )
}
export function box(p, c, x, y, z, w, h, d, r = 0.055) {
  const a = Math.min(w, h, d),
    b = Math.round((w / a) * 25) / 25,
    e = Math.round((h / a) * 25) / 25,
    f = Math.round((d / a) * 25) / 25
  const rad = Math.min(Math.round((r / a) * 20) / 20, 0.5)
  return part(
    p,
    geometry([b, e, f, rad].join(), () => new RoundedBoxGeometry(b, e, f, rad > 0.25 ? 3 : 2, rad)),
    c,
    x,
    y,
    z,
    w / b,
    h / e,
    d / f,
  )
}
export function cyl(p, c, x, y, z, r, h, ratio = 1, n = 24) {
  return part(
    p,
    geometry('c' + ratio + ':' + n, () => new T.CylinderGeometry(0.5 * ratio, 0.5, 1, n)),
    c,
    x,
    y,
    z,
    2 * r,
    h,
    2 * r,
  )
}
export function ring(p, c, x, y, z, r, t) {
  const ratio = Math.max(0.012, Math.round((t / r) * 100) / 100)
  const o = part(
    p,
    geometry('r' + ratio, () => new T.TorusGeometry(1, ratio, 8, 36)),
    c,
    x,
    y,
    z,
    r,
    r,
    r,
  )
  o.rotation.x = PI / 2
  return o
}
export function lathe(p, c, x, y, z, profile) {
  return part(
    p,
    geometry(
      'lathe' + JSON.stringify(profile),
      () =>
        new T.LatheGeometry(
          profile.map(([r, y]) => new T.Vector2(r, y)),
          32,
        ),
    ),
    c,
    x,
    y,
    z,
  )
}
export function line(p, c, points, r) {
  const curve = new T.CatmullRomCurve3(points.map((v) => new T.Vector3(...v)))
  return part(p, new T.TubeGeometry(curve, Math.max(8, points.length * 3), r, 8, false), c, 0, 0, 0)
}
export function shade(p, x, z, w, d, y = 0.009, opacity = 0.39) {
  const o = part(
    p,
    geometry('shade', () => new T.PlaneGeometry()),
    0xffffff,
    x,
    y,
    z,
    w,
    d,
    1,
  )
  o.rotation.x = -PI / 2
  o.alpha = opacity
  return o
}
// The modelling tree stays CPU-side. Batch identical primitives, including across characters.
export function bake(root, scene, dynamic = false, field = false) {
  const batches = new Map()
  const materials = new Map()
  const ao = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 v;varying float strength;void main(){v=uv*2.-1.;strength=instanceColor.x;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;varying float strength;void main(){float a=max(0.,1.-dot(v,v));gl_FragColor=vec4(.20,.065,.012,strength*a*a);}`,
  })
  root.traverse((o) => {
    if (!o.shape) return
    const key = o.shape.id + ':' + (o.finish || 'vinyl')
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key).push(o)
  })
  const updates = []
  for (const list of batches.values()) {
    const g = list[0].shape,
      finish = list[0].finish || 'vinyl'
    if (!materials.has(finish)) materials.set(finish, surface(finish))
    const shadow = list[0].alpha !== undefined
    const material = shadow ? ao : materials.get(finish)
    if (field) {
      updates.push(fieldBatch(scene, list, material, !shadow && finish !== 'visor', geometry))
      continue
    }
    const mesh = new T.InstancedMesh(g, material, list.length)
    mesh.castShadow = mesh.receiveShadow = !shadow && finish !== 'visor'
    mesh.frustumCulled = !dynamic
    if (dynamic) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    list.forEach((o, i) => mesh.setColorAt(i, shadow ? new T.Color(o.alpha, 0, 0) : o.tint))
    updates.push(() => {
      for (let i = 0; i < list.length; i++) mesh.setMatrixAt(i, list[i].matrixWorld)
      mesh.instanceMatrix.needsUpdate = true
    })
    scene.add(mesh)
  }
  if (field) {
    if (!dynamic) root.updateMatrixWorld()
    let lastX, lastZ, last
    let frame = 0
    return (view, defer = false) => {
      const x = view.x - scene.position.x,
        z = view.z - scene.position.z
      if (
        (!dynamic || defer) &&
        last &&
        Math.abs(lastX - x) < 0.12 &&
        Math.abs(lastZ - z) < 0.12 &&
        last.nearX === view.nearX &&
        last.nearZ === view.nearZ &&
        last.rise === view.rise
      )
        return
      if (dynamic) updateActors(root, ++frame)
      for (const update of updates) update(view, x, z, frame)
      last = view
      lastX = x
      lastZ = z
    }
  }
  const sync = () => {
    root.updateMatrixWorld()
    for (const update of updates) update()
  }
  sync()
  return sync
}
