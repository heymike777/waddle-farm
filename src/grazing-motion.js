function ease(x) {
  const u = Math.max(0, Math.min(1, x))
  return u * u * (3 - 2 * u)
}

// Two short strides towards the grass. Feet are ordered hind, front on each side.
export function grazingMotion(base, body, face, muzzle, feet, sheep = false) {
  const stride = sheep ? 0.15 : 0.19
  const muzzleHeight = muzzle.position.y
  const rest = feet.map(({ leg }) => leg.position.z)
  return (time) => {
    const t = time % 14
    const grazing = ease((t - 2.8) / 1.15) - ease((t - 9.1) / 1.25)
    const chewing = Math.sin(time * 5.2) * (ease((t - 4) / 0.6) - ease((t - 11.6) / 0.8))
    const returning = t >= 10.8
    const beat = returning ? (t - 10.8) / 0.31 : t / 0.34
    const direction = returning ? -1 : 1
    const travel = Math.min(8, beat)
    const distance = direction * stride * (travel / 4 - 1 - Math.sin(travel * Math.PI / 4) * 0.06)
    const sway = Math.sin(travel * Math.PI / 2) * ease(travel) * ease(8 - travel)
    base.position.z = distance
    body.position.y = 0.012 * sway * sway
    body.rotation.z = 0.024 * sway

    // Keep each hoof planted in pasture space until its own swing.
    for (let j = 0; j < feet.length; j++) {
      const { leg, stem } = feet[j]
      const start = returning ? 3 - j : j
      const step = ease(beat - start) + ease(beat - start - 4)
      const lift = 0.048 * Math.sin(Math.PI * step) ** 2
      const reach = direction * stride * (step - 1) - distance
      leg.position.z = rest[j] + reach
      leg.position.y = 0.28 + lift
      // Angle the lower leg back to the hip without tilting the hoof.
      const height = 0.24 - lift
      stem.position.set(0, -0.106 - lift / 2, -reach / 2)
      stem.scale.y = Math.hypot(height, reach)
      stem.rotation.x = -Math.atan2(reach, height)
    }

    // Reach down and forward from the shoulders, then crop the grass.
    const bite = 0.5 + 0.5 * Math.sin(time * 3.4)
    const search = Math.sin(time * 1.65) * grazing
    // The sheep's short nose needs a deeper bow to reach the blades.
    const drop = sheep ? 0.28 : 0.193
    const pitch = sheep ? 0.83 : 0.65
    face.position.set(0.055 * search, 0.67 - grazing * (drop + 0.026 * bite), 0.48 + 0.16 * grazing)
    face.rotation.x = grazing * (pitch + 0.07 * bite) + 0.035 * sway
    face.rotation.y = 0.16 * search
    muzzle.position.x = 0.014 * chewing
    muzzle.position.y = muzzleHeight + 0.008 * chewing
  }
}
