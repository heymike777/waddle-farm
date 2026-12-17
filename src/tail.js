import * as T from 'three'

// Sweep a tapered tube along a chain of fixed-length links. Each ring follows
// the previous frame of the curve, so even a vertical curl has no twist seam.
export function tailTube(length, radius, lag, pose) {
  const links = 32,
    sides = 14
  const mesh = new T.CylinderGeometry(1, 1, 1, sides, links, true)
  const { position, normal } = mesh.attributes
  position.setUsage(T.DynamicDrawUsage)
  normal.setUsage(T.DynamicDrawUsage)
  const center = new T.Vector3(),
    tangent = new T.Vector3()
  const across = new T.Vector3(),
    perpendicular = new T.Vector3(),
    radial = new T.Vector3()
  const circle = Array.from({ length: sides + 1 }, (_, i) => {
    const a = (2 * Math.PI * i) / sides
    return [Math.sin(a), Math.cos(a)]
  })
  const rings = Array.from({ length: links + 1 }, (_, j) => {
    const u = j / links
    return {
      u,
      index: j * (sides + 1),
      width: radius(u),
      slope: (radius(u + 0.001) - radius(u - 0.001)) / (0.002 * length),
      yaw: 0,
      pitch: 0,
    }
  })
  let last
  function wag(t, phase, motion, jump, turn) {
    const dt = t - last
    last = t
    center.set(0, 0, 0)
    across.set(1, 0, 0)
    for (const ring of rings) {
      const { u, width, slope } = ring
      // Relax the tip more slowly so turns and stops travel along the tail.
      const follow = dt >= 0 && dt < 0.5 ? 1 - Math.exp(-dt / (0.022 + lag * u * u)) : 1
      pose(ring, center, follow, t, phase, motion, jump, turn)
      const horizontal = Math.cos(ring.pitch)
      tangent.set(-Math.sin(ring.yaw) * horizontal, Math.sin(ring.pitch), -Math.cos(ring.yaw) * horizontal)
      if (u > 0) center.addScaledVector(tangent, length / links)
      perpendicular.crossVectors(tangent, across).normalize()
      across.crossVectors(perpendicular, tangent)
      let index = ring.index
      for (const [sin, cos] of circle) {
        radial.copy(across).multiplyScalar(sin).addScaledVector(perpendicular, cos)
        position.setXYZ(
          index,
          center.x + width * radial.x,
          center.y + width * radial.y,
          center.z + width * radial.z,
        )
        radial.addScaledVector(tangent, -slope).normalize()
        normal.setXYZ(index++, radial.x, radial.y, radial.z)
      }
    }
    position.needsUpdate = normal.needsUpdate = true
  }
  return { mesh, wag }
}
