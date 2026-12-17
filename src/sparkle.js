import * as T from 'three'

// Sparkles face the camera, with a warm halo around a crisp four-point star.
export function sparkles(scene, limit) {
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
    varying vec2 corner;
    void main(){
      corner=uv*2.-1.;
      vec4 center=modelViewMatrix*instanceMatrix[3];
      center.xy+=position.xy*instanceMatrix[0].x;
      gl_Position=projectionMatrix*center;
    }`,
      fragmentShader: `
    varying vec2 corner;
    void main(){
      vec2 p=abs(corner)*vec2(1.09,.92);
      float halo=pow(max(0.,1.-length(p)),3.);
      float star=1.-smoothstep(.59,.72,sqrt(p.x)+sqrt(p.y));
      gl_FragColor=vec4(vec3(.94,.446,.016)*halo+star*vec3(1.,.98,.94),1.);
    }`,
    }),
    limit,
  )
  const matrix = new T.Matrix4()
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  scene.add(mesh)
  return (particles) => {
    mesh.count = 0
    for (const { age, o } of particles) {
      if (age >= 1) continue
      matrix.makeScale(0.81 * o.scale.x, 1, 1).setPosition(o.position)
      mesh.setMatrixAt(mesh.count++, matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}

// A short ribbon tracks the same arc as the carrot. Widen it perpendicular
// to the screen-space tangent to keep its thickness constant through a turn.
export function trails(scene, capacity) {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `varying vec2 arc;void main(){arc=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 arc;void main(){
      float y=abs(arc.y*2.-1.);
      float line=1.-smoothstep(.0,.17*arc.x+.006,y);
      float haze=pow(1.-y,3.)*arc.x;
      gl_FragColor=vec4(mix(vec3(1.,.37,.006),vec3(1.,1.,.73),line),smoothstep(.0,.25,arc.x)*min(1.,line+haze));
    }`,
  })
  const segments = 18
  const ribbons = Array.from({ length: capacity }, () => {
    const m = new T.Mesh(new T.PlaneGeometry(1, 1, segments, 1), material)
    m.visible = false
    m.renderOrder = 2
    m.frustumCulled = false
    scene.add(m)
    return m
  })
  const a = new T.Vector3(),
    b = new T.Vector3()
  function point(out, from, to, height, t) {
    out.lerpVectors(from, to, t)
    out.y += height * Math.sin(Math.PI * t)
  }
  return (slot, source, to, height, t) => {
    const mesh = ribbons[slot]
    mesh.visible = !!source && t > 0.025 && t < 0.96
    if (!mesh.visible) return
    const v = mesh.geometry.attributes.position
    for (let i = 0; i <= segments; i++) {
      const u = Math.max(0, t - 0.372),
        f = u + (i * (t - u)) / segments
      point(a, source, to, height, f)
      point(b, source, to, height, f + 0.002)
      b.sub(a).normalize()
      const width = 0.133 * Math.min(1, (1 - t) * 6)
      const dx = width * (0.79 * b.y - 0.619 * b.z),
        dy = -width * 0.79 * b.x,
        dz = width * 0.619 * b.x
      v.setXYZ(i, a.x + dx, a.y + dy, a.z + dz)
      v.setXYZ(i + segments + 1, a.x - dx, a.y - dy, a.z - dz)
    }
    v.needsUpdate = true
  }
}
