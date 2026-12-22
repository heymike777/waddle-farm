import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// The camera is orthographic. Compare each part in screen space, including
// height, rather than assuming an entire farm shares one distance to the eye.
export function fieldView(focus, width, height, pitch, quality) {
  const halfX = width / 2
  const halfZ = height / (2 * Math.sin(pitch))
  const detail = [0.72, 0.57, 0.44][quality]
  return {
    x: focus.x,
    z: focus.z,
    rise: 1 / Math.tan(pitch),
    halfX,
    halfZ,
    nearX: halfX * detail,
    nearZ: halfZ * detail,
    shadowSize: [0.14, 0.25, 0.42][quality],
  }
}

// The low meshes preserve local scale, normals and the original material.
// Share them across farms, including after a zone leaves the scene cache.
export function reducedShape(g, cache) {
  // Rebuilding a primitive would lose sculpted vertices and painted markings,
  // for example on a shopper's tail made from a bent cylinder.
  if (g.attributes.color || g.attributes.position.usage !== T.StaticDrawUsage) return g
  const p = g.parameters
  const key = 'field-lod:' + g.id
  switch (g.type) {
    case 'SphereGeometry': {
      if (p.widthSegments <= 6) return g
      const n = Math.max(6, Math.floor(p.widthSegments * 0.65))
      return cache(
        key,
        () =>
          new T.SphereGeometry(
            p.radius,
            n,
            Math.max(4, Math.ceil(p.heightSegments * 0.65)),
            p.phiStart,
            p.phiLength,
            p.thetaStart,
            p.thetaLength,
          ),
      )
    }
    case 'CylinderGeometry':
      if (p.radialSegments < 12) return g
      return cache(
        key,
        () =>
          new T.CylinderGeometry(
            p.radiusTop,
            p.radiusBottom,
            p.height,
            Math.ceil(p.radialSegments * 0.6),
            p.heightSegments,
            p.openEnded,
            p.thetaStart,
            p.thetaLength,
          ),
      )
    case 'TorusGeometry':
      return cache(
        key,
        () =>
          new T.TorusGeometry(
            p.radius,
            p.tube,
            Math.min(6, p.radialSegments),
            Math.min(24, p.tubularSegments),
            p.arc,
          ),
      )
    case 'RoundedBoxGeometry':
      return cache(key, () => new RoundedBoxGeometry(p.width, p.height, p.depth, 1, p.radius))
    default:
      return g
  }
}

// A parked model can contain an entire cart or dozens of possible products.
// Skip its descendants and use the frame marker to reject stale transforms.
export function updateActors(node, frame) {
  if (node.position.y <= -50) return
  const { x, y, z } = node.scale
  if (Math.abs(x) <= 0.001 && Math.abs(y) <= 0.001 && Math.abs(z) <= 0.001) return
  node.updateWorldMatrix(false, false)
  if (node.shape) node.fieldFrame = frame
  for (let i = 0; i < node.children.length; i++) updateActors(node.children[i], frame)
}

// Keep the two instance buffers allocated. Repack only the prefix submitted to
// WebGL. Source indices can change as a customer walks in, so colours move too.
function buffer(scene, shape, material, length, lit) {
  const mesh = new T.InstancedMesh(shape, material, length)
  mesh.frustumCulled = false
  mesh.receiveShadow = lit
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0, new T.Color())
  mesh.instanceColor.setUsage(T.DynamicDrawUsage)
  mesh.count = 0
  mesh.visible = false
  scene.add(mesh)
  return mesh
}
function upload(mesh, count, cast) {
  mesh.count = count
  mesh.visible = count > 0
  mesh.castShadow = cast
  if (!count) return
  for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
    attr.clearUpdateRanges()
    attr.addUpdateRange(0, count * attr.itemSize)
    attr.needsUpdate = true
  }
}

export function fieldBatch(scene, list, material, lit, cache) {
  const g = list[0].shape
  if (!g.boundingSphere) g.computeBoundingSphere()
  const { center, radius } = g.boundingSphere
  const low = reducedShape(g, cache)
  const full = buffer(scene, g, material, list.length, lit)
  const far = low === g ? null : buffer(scene, low, material, list.length, lit)
  const colors = list.map((o) => (o.alpha === undefined ? o.tint : new T.Color(o.alpha, 0, 0)))
  return (view, cx, cz, frame) => {
    let count = 0,
      distant = 0,
      distantShadow = false
    const { rise, halfX, halfZ, nearX, nearZ } = view
    for (let j = 0; j < list.length; j++) {
      if (frame && list[j].fieldFrame !== frame) continue
      const matrix = list[j].matrixWorld,
        m = matrix.elements
      // Hidden props are parked below the playable plane by the animation code.
      if (m[13] < -20) continue
      const x = m[12] - cx + center.x * m[0] + center.y * m[4] + center.z * m[8]
      const y = m[13] + center.x * m[1] + center.y * m[5] + center.z * m[9]
      const z = m[14] - cz + center.x * m[2] + center.y * m[6] + center.z * m[10]
      const screenZ = z - y * rise
      // Projected bounds of the transformed local sphere, also valid for
      // non-uniform scales and rotated children. Retain the sun-facing fringe.
      const rx = radius * (Math.abs(m[0]) + Math.abs(m[4]) + Math.abs(m[8]))
      const ry = radius * (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9]))
      const rz = radius * (Math.abs(m[2]) + Math.abs(m[6]) + Math.abs(m[10]))
      if (rx + ry + rz < 0.002) continue
      const right = halfX + rx + 0.22,
        front = halfZ + rz + ry * rise + 0.22
      if (x > right || screenZ > front) continue
      if (x < -right || screenZ < -front) {
        const height = y + ry
        if (!lit || x + 0.68 * height < -right || screenZ + (rise - 0.34) * height < -front) continue
      }
      const coarse = far && (Math.abs(x) > nearX || Math.abs(screenZ) > nearZ)
      const mesh = coarse ? far : full
      const slot = coarse ? distant++ : count++
      if (coarse && Math.max(rx, ry, rz) > view.shadowSize) distantShadow = true
      mesh.setMatrixAt(slot, matrix)
      mesh.setColorAt(slot, colors[j])
    }
    upload(full, count, lit)
    if (far) upload(far, distant, lit && distantShadow)
  }
}

// React to sustained pressure, not a single shader compilation or a background
// tab. Recovery is deliberately slower to avoid oscillating on a busy bridge.
export function frameBudget() {
  let level = 0,
    elapsed = 0,
    frames = 0,
    fast = 0
  return {
    get level() {
      return level
    },
    sample(dt) {
      if (!(dt > 0 && dt <= 0.12)) return
      elapsed += dt
      frames++
      if (elapsed < 1.6) return
      const fps = frames / elapsed
      elapsed = frames = 0
      fast = fps >= 57 ? fast + 1 : 0
      if (fps < 52 && level < 2) level++
      else if (fast >= 4 && level > 0) {
        level--
        fast = 0
      } else return
      return level
    },
  }
}
