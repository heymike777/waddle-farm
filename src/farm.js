import { shore, span, laneZ, laneHalfWidth } from './grounds.js'
import { rowDepth, creekHalfWidth, bridgeX } from './roads.js'
import { bed, sale, plotAt } from './rules.js'
export { bed, sale }
import * as T from 'three'
import { part, group, ball, box, cyl, ring, shade, lathe, line, PI, TAU } from './toys.js'

const wood = 0xda8842,
  edge = 0xf5ab53,
  iron = 0x77412c,
  cream = 0xfff1ce,
  red = 0xe83e30
let seed = 174
function rand() {
  seed = (seed * 16807) % 2147483647
  return seed / 2147483647
}
const sides = [-1, 1]
export function terrain(scene, hills, linked = false) {
  // Keep the shoreline, path and detail in the ground material to avoid large texture downloads.
  const geo = new T.PlaneGeometry(112, 80).rotateX(-PI / 2)
  const mat = new T.MeshPhongMaterial({ specular: 0x060300 })
  const time = { value: 0 }
  time.origin = { value: new T.Vector2() }
  time.frontier = { value: 0 }
  mat.onBeforeCompile = (s) => {
    s.uniforms.clock = time
    s.uniforms.estateOrigin = time.origin
    s.uniforms.frontier = time.frontier
    s.vertexShader =
      'varying vec3 pos;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n pos=position;')
    s.fragmentShader =
      `varying vec3 pos;
      uniform float clock;
      uniform vec2 estateOrigin;
      uniform float frontier;
      float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
      float noise(vec2 p){
        vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),u.x),u.y);
      }
    ` +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      vec2 p=pos.xz+estateOrigin;
      float t=clock;
      float grain=noise(p*49.)-.5;
      float n=noise(p*2.7)-.5;
      float bank=p.x-(7.31+.578*p.y+.145*sin(1.6*p.y));
      vec2 world=p;
      const float spacing = ${span.toFixed(2)};
      ${
        linked
          ? `
      // Evaluate both rows in stable map coordinates, even at a diagonal.
      const float row = ${rowDepth.toFixed(2)};
      float lower = step(5.,frontier)*step(row*.5,world.y);
      vec2 bounds = mix(vec2(-min(frontier,4.),0.), vec2(-4.,frontier-9.), lower);
      p.x -= clamp(floor(world.x/spacing+.5),bounds.x,bounds.y)*spacing;
      p.y -= lower*row;
      `
          : ''
      }
      float dist=min(
        max(abs(p.x+1.39-.291*p.y)-1.79, p.y-1.6),
        max(abs(p.x-.71*p.y+.7)-2.89,-p.y-.56));
      dist=min(dist,length((p-vec2(-.62,1.06))*vec2(1.,.96))-2.39);
      dist=min(dist,length((p-vec2(-2.01,-5.5))*vec2(1.,1.16))-1.61);
      // Round the market path back toward the lane, leaving a grassy riverbank.
      dist=min(dist,length(p-vec2(6.7,clamp(p.y,2.25,6.78)))-.94);
      float corner=length(max(p-vec2(6.32,6.77),vec2(0.)))-1.35;
      dist=max(dist,max(-p.y-5.77,corner));
      ${
        linked
          ? `
      dist=min(dist,max(abs(p.y-${laneZ})-${laneHalfWidth},max(bounds.x*spacing-world.x,world.x-bounds.y*spacing)));
      if(frontier>=5.){
        bank=max(bank,${creekHalfWidth}-abs(world.y-row*.5)+.12*n);
        float bridgeColumn=clamp(floor((world.x-(${bridgeX.toFixed(2)}))/spacing+.5),-4.,frontier-9.);
        float bridgePath=abs(world.x-bridgeColumn*spacing-(${bridgeX.toFixed(2)}))-.95;
        dist=min(dist,max(bridgePath,abs(world.y-row*.5)-row*.5));
      }
      p=world;
      `
          : ''
      }
      dist+=.175*n+.123*(noise(p*10.)-.5)+.063*(noise(19.*p)-.5)+.024*grain;
      vec3 grass=mix(vec3(.242,.451,.023),vec3(.407,.585,.048),noise(p*.74));
      vec3 sand=vec3(.948,.44,.162)*(.926+.086*noise(p*1.1));
      ${hills ? 'grass=mix(grass,vec3(.86,.47,.035),.33+.36*noise(p*.64));sand*=vec3(1.,1.22,1.31);' : ''}
      float lawn=smoothstep(-.018,.018,dist);
      vec3 col=mix(sand,grass,lawn);
      col*=1.-.161*exp(-abs(dist+.029)*19.)+.047*exp(-abs(dist-.021)*39.);
      col*=1.+grain*.119+.064*n+(.073+.094*lawn)*(noise(19.*p)-.5);
      if(bank>0.){
        float depth=smoothstep(.0,1.85,bank);
        vec3 aqua=mix(vec3(.028,.69,.65),vec3(.001,.434,.68),depth);
        vec2 waveUV=p*vec2(2.,4.)+vec2(.22*t,.31*sin(.91*t+p.x));
        float w=noise(waveUV+noise(p*2.+t*.43))+.2*noise(p*7.-t*.31);
        float ripples=smoothstep(.71,.81,w)*(1.-smoothstep(.81,.9,w));
        vec2 st=p*vec2(1.7,3.8)+noise(.8*p+t*.26)*2.5;
        float caustic=abs(sin(st.x+t*.46)+sin(st.y+sin(st.x+2.6*t)*.81));
        aqua+=vec3(.12,.173,.18)*(1.-smoothstep(.0,.11,caustic))*(.45+.32*sin(st.y+t));
        aqua+=vec3(.114,.205,.152)*ripples+.041*n+.111*w;
        float foam=1.-smoothstep(.0,.045,abs(bank-.526-.06*sin(t+5.*p.y)-.11*n));
        aqua+=foam*.62;
        col=mix(vec3(.42,.21,.062),aqua,smoothstep(.06,.13,bank));
        col*=.59+.41*smoothstep(.1,.58,bank);
        vec2 tile=p*vec2(.86,.62);
        float sparkle=hash(floor(tile));
        vec2 glint=abs(fract(tile)-.5-.55*(vec2(sparkle,fract(33.*sparkle))-.5));
        float twinkle=pow(max(0.,cos(2.5*t+sparkle*93.)),5.);
        float star=exp(-174.*glint.x-18.*glint.y)+exp(-188.*glint.y-17.*glint.x);
        col+=twinkle*(star*6.+.54*exp(-length(glint)*11.))*smoothstep(.33,.75,bank);
      }
      diffuseColor.rgb=col;`,
      )
  }
  const ground = new T.Mesh(geo, mat)
  ground.receiveShadow = true
  scene.add(ground)
  return time
}
function tree(p, x, z, size, autumn = false) {
  const g = group(p, x, 0, z)
  g.scale.setScalar(size)
  shade(g, 0, 0, 3.8, 2.9, 0.012, 0.51)
  lathe(g, 0x98501e, 0, 0, 0, [
    [0, 0],
    [0.46, 0],
    [0.326, 0.24],
    [0.24, 0.98],
    [0.35, 1.62],
    [0, 1.72],
  ])
  for (let i = 0; i < 5; i++) {
    const f = group(g)
    f.rotation.y = (i * TAU) / 5
    ball(f, 0x995521, 0, 0.235, 0.289, 0.264, 0.786, 0.32).rotation.x = -0.64
  }
  // Overlapping skirts of leaves with hanging tips.
  ball(g, autumn ? 0xad3f13 : 0x49841a, 0, 2.073, 0, 2.376, 1.935, 2.33)
  for (let layer = 0; layer < 3; layer++) {
    const count = [11, 10, 7][layer]
    for (let i = 0; i < count; i++) {
      const branch = group(g)
      branch.rotation.y = (i * TAU) / count + layer * 0.37
      const leaf = ball(
        branch,
        (autumn ? [0xdd5515, 0xff8821, 0xffbe24] : [0x548e1c, 0x81bf20, 0xa6d728])[layer],
        0,
        1.791 + 0.519 * layer + 0.145 * rand(),
        1.06 - 0.165 * layer,
        0.926 - layer * 0.015,
        1.236 + 0.16 * rand() - 0.141 * layer,
        0.546,
      )
      leaf.rotation.x = -0.31 - 0.228 * layer
      leaf.rotation.z = 0.105 * Math.sin(i * 21)
    }
  }
  ball(g, autumn ? 0xffbe24 : 0x8dc62a, 0, 3.075, 0, 1.421, 0.701, 1.451)
  for (let i = 0; i < 5; i++) {
    const a = (TAU * i) / 5
    ball(
      g,
      autumn ? 0xffdb40 : 0xa3d632,
      Math.sin(a) * 0.35,
      3.326,
      Math.cos(a) * 0.35,
      0.571,
      0.214,
      0.866,
    ).rotation.set(0.305, a, 0, 'YXZ')
  }
}
function clump(p, x, z, s) {
  const g = group(p, x, 0, z)
  g.scale.setScalar(s)
  shade(g, 0, 0, 1.42, 0.854, 0.017, 0.41)
  for (let i = 0; i < 7; i++) {
    const stem = group(g)
    stem.rotation.y = i * 2.399
    const leaf = ball(stem, [0x76ad1e, 0x539726, 0x98c718][i % 3], 0, 0.31, 0.215, 0.239, 0.885, 0.231)
    leaf.rotation.x = 0.24 + 0.72 * (i / 6)
  }
}
function lily(p, x, z, r, rotation) {
  const g = group(p, x, 0.048, z)
  g.rotation.y = rotation
  g.scale.setScalar(r)
  part(g, lilyGeo, 0x96cc35, 0, 0, 0)
  shade(g, 0.04, 0.05, 3.4, 3.4, -0.038, 0.64)
  for (let i = 0; i < 6; i++) {
    const spoke = group(g)
    spoke.rotation.y = 0.64 + 0.892 * i
    box(spoke, 0x83be29, 0, 0.084, 0.48, 0.034, 0.014, 0.84, 0.004)
  }
  const arc = part(g, waterArc, 0x8cf5f6, 0, -0.015, 0)
  arc.rotation.x = PI / 2
}
const lilyGeo = new T.CylinderGeometry(0.98, 1, 0.158, 42, 1, false, 0.247, TAU - 0.494)
const waterArc = new T.TorusGeometry(1.127, 0.023, 5, 34, 4.14)
export function marketFence(p) {
  fence(p, 4.22, 6.04, 5.63, 5.22, 2)
}

function fence(p, x, z, X, Z, n) {
  const L = Math.hypot(X - x, Z - z)
  const g = group(p, x, 0, z)
  g.rotation.y = Math.atan2(z - Z, X - x)
  for (let i = 0; i <= n; i++) {
    const a = (L * i) / n
    shade(g, a, 0, 0.68, 0.59)
    box(g, wood, a, 0.453, 0, 0.274, 0.982, 0.282, 0.076).finish = 'wood'
    box(g, edge, a, 0.947, 0, 0.258, 0.047, 0.269, 0.023)
    for (const k of sides)
      ball(g, 0x89b329, a + 0.175 * k, 0.061, 0.126, 0.127, 0.256, 0.112).rotation.z = -k * 0.48
    if (i < n)
      for (const y of [0.32, 0.689])
        box(g, y > 0.4 ? 0xe49849 : 0xc67735, a + (L / n) * 0.5, y, 0, L / n, 0.195, 0.137, 0.03).finish =
          'wood'
    for (const y of [0.32, 0.689]) ball(g, iron, a, y, 0.124, 0.05)
  }
}
function flower(p, x, z, s) {
  const g = group(p, x, 0, z)
  g.scale.setScalar(s)
  shade(g, 0, 0, 0.53, 0.42)
  for (const a of sides) ball(g, 0x6ab322, 0.093 * a, 0.049, 0, 0.119, 0.265, 0.123).rotation.z = -a
  const bloom = group(g, 0, 0.184, 0.023)
  bloom.rotation.x = -1.32
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.16
    ball(bloom, 0xfffcf4, Math.cos(a) * 0.128, Math.sin(a) * 0.128, 0, 0.208, 0.148, 0.096).rotation.z = a
    ball(g, 0x6dad18, Math.cos(a) * 0.137, 0.05, Math.sin(a) * 0.137, 0.172, 0.095, 0.257).rotation.y = -a
  }
  ball(bloom, 0xffbb15, 0, 0, 0.05, 0.15, 0.145, 0.116)
  return g
}
function barrel(p, x, z) {
  const g = group(p, x, 0, z)
  shade(g, 0, 0, 1.76, 1.21, 0.01, 0.68)
  lathe(g, 0xac581f, 0, 0, 0, [
    [0, 0],
    [0.38, 0],
    [0.43, 0.33],
    [0.436, 0.58],
    [0.39, 0.956],
    [0, 0.956],
  ])
  for (let i = 0; i < 16; i++) {
    const slat = group(g)
    slat.rotation.y = (i * TAU) / 16
    ball(slat, [0xc37435, 0xb6682b, 0xb6622d][i % 3], 0, 0.476, 0.384, 0.179, 0.933, 0.144)
  }
  for (const y of [0.205, 0.739]) cyl(g, 0x663827, 0, y, 0, 0.466, 0.08)

  ring(g, 0xe68c39, 0, 0.967, 0, 0.365, 0.039)
  for (let i = -2; i <= 2; i++)
    box(g, wood, i * 0.122, 0.962, 0, 0.114, 0.028, Math.sqrt(0.345 ** 2 - (i * 0.122) ** 2) * 1.95, 0.009)
}
function barn(p, x, z) {
  const g = group(p, x, 0, z)
  g.rotation.y = 0.44
  g.scale.setScalar(0.747)
  shade(g, 0, 0.4, 7.36, 5.75, 0.013, 0.78)
  box(g, 0xae2622, 0, 1.4, 0, 4.59, 2.8, 3.4)
  for (let i = -6; i <= 6; i++) {
    const h = 3.951 - Math.abs(i) * 0.212
    box(g, i % 2 ? red : 0xcf2e27, 0.349 * i, h * 0.5, 1.72, 0.35, h, 0.123, 0.025)
  }
  for (const k of sides) box(g, cream, 0, 1.139, 1.921, 0.256, 3.122, 0.108, 0.02).rotation.z = k * 0.825
  for (const s of sides) {
    box(g, cream, 2.239 * s, 1.32, 1.81, 0.18, 2.64, 0.177)
    box(g, cream, 1.284 * s, 1.226, 1.87, 0.191, 2.437, 0.199)
    const roof = group(g, s * 1.259, 3.38, 0)
    roof.rotation.z = -s * 0.546
    box(roof, 0xb11f22, 0, 0, 0, 3.06, 0.21, 4.11)
    for (let i = -5; i <= 5; i++) box(roof, 0xf73a28, 0, 0.098, i * 0.37, 3.046, 0.164, 0.378, 0.037)
    box(roof, cream, 0, 0, 2.044, 3.126, 0.21, 0.191)
  }
  box(g, cream, 0, 2.39, 1.869, 4.69, 0.2, 0.205)
  barrel(g, 2.807, 1.841)
  barrel(g, 2.426, 2.586)
}
export const counter = { x: 3.58, z: 3.14, angle: -0.61 }
function stall(p, hills, accent) {
  const g = group(p, counter.x, 0, counter.z)
  g.rotation.y = counter.angle
  shade(g, 0, 0.13, 4.472, 2.93, 0.014, 0.61)
  box(g, 0x9c501b, 0, 0.49, 0, 2.741, 0.998, 1.024)
  for (let i = -4; i <= 4; i++)
    box(g, i % 2 ? wood : 0xee9b43, i * 0.3, 0.524, 0.546, 0.295, 0.953, 0.084, 0.013)
  for (const s of sides) {
    box(g, wood, s * 1.285, 1.477, -0.22, 0.171, 3.001, 0.178)
    box(g, edge, s * 1.32, 0.491, 0.55, 0.124, 0.981, 0.116)
  }
  box(g, 0xb46624, 0, 0.948, 0, 2.895, 0.12, 1.36)
  for (let i = -1; i <= 1; i++)
    box(g, 0xffb556, 0, 1.038, i * 0.465, 3.25, 0.158, 0.469, 0.027).finish = 'wood'
  // A continuous curved canopy with a softly scalloped hanging valance.
  const profile = new T.Shape()
  profile.moveTo(-0.221, 0.084)
  profile.lineTo(0.221, 0.084)
  profile.lineTo(0.221, -0.067)
  profile.bezierCurveTo(0.222, -0.354, -0.222, -0.354, -0.221, -0.067)
  profile.closePath()
  const scallop = new T.ExtrudeGeometry(profile, {
    depth: 0.082,
    bevelSegments: 4,
    bevelThickness: 0.028,
    bevelSize: 0.022,
    curveSegments: 12,
  })
  for (let i = -3; i <= 3; i++) {
    const c = i % 2 ? (accent ?? (hills ? 0x8340c5 : 0xf33430)) : 0xfff4e3
    box(g, c, i * 0.486, 2.99, -0.191, 0.489, 0.171, 1.947, 0.064).rotation.x = 0.259
    part(g, scallop, c, i * 0.486, 2.709, 0.697)
  }
  const bell = group(g, -0.092, 1.14, 0.5)
  bell.scale.setScalar(1.11)
  cyl(bell, 0x632e10, 0, 0.029, 0, 0.214, 0.074)
  ring(bell, 0xa66217, 0, 0.075, 0, 0.193, 0.023)
  lathe(bell, 0xffb710, 0, 0.083, 0, [
    [0.188, 0],
    [0.182, 0.041],
    [0.151, 0.075],
    [0.144, 0.128],
    [0.102, 0.171],
    [0.049, 0.192],
    [0, 0.192],
  ]).finish = 'gloss'
  cyl(bell, 0x91430a, 0, 0.285, 0, 0.029, 0.08)
  ball(bell, 0xffb30a, 0, 0.337, 0, 0.094).finish = 'gloss'
  const zone = group(p, sale.x, 0.025, sale.z)
  zone.rotation.y = counter.angle
  zone.scale.set(1.22, 1, 1.23)
  for (const s of sides) {
    box(zone, 0xfffbdc, 0, 0, 0.663 * s, 1.627, 0.018, 0.033, 0.007)
    box(zone, 0xfffbdc, 1.013 * s, 0, 0, 0.033, 0.018, 0.929, 0.007)
    for (const k of sides) {
      const pts = []
      for (let i = 0; i <= 7; i++)
        pts.push([
          s * (0.809 + 0.204 * Math.cos((i * PI) / 14)),
          0,
          k * (0.463 + 0.2 * Math.sin((i * PI) / 14)),
        ])
      line(zone, 0xfffbdc, pts, 0.017)
    }
  }
}
export function windmill(parent, x, z, actors = parent) {
  const g = group(parent, x, 0, z)
  shade(g, 0, 0, 4.7, 3)
  cyl(g, 0xffedb5, 0, 1.58, 0, 1.37, 3.16, 0.68, 32)
  cyl(g, 0xa54e22, 0, 0.17, 0, 1.41, 0.34)
  for (const y of [1.4, 2.95]) cyl(g, 0xb45327, 0, y, 0, 1.48 - y * 0.12, 0.12)
  lathe(g, 0x7143b8, 0, 0, 0, [
    [0, 3],
    [1.26, 3],
    [1.31, 3.13],
    [1.18, 3.36],
    [0.84, 3.72],
    [0, 4.18],
  ])
  ball(g, 0xffc124, 0, 4.18, 0, 0.26)
  box(g, 0x84401b, 0, 0.53, 1.27, 0.78, 1.11, 0.21, 0.1)
  ball(g, 0xffc947, 0.22, 0.55, 1.39, 0.13)
  for (const side of [-1, 1]) {
    const window = group(g)
    window.rotation.y = side * 0.92
    box(window, 0xffac42, 0, 2.1, 1.1, 0.5, 0.68, 0.13)
    box(window, 0x443163, 0, 2.1, 1.18, 0.36, 0.53, 0.08)
  }
  const rotor = group(actors, x, 2.67, z + 1.54)
  rotor.rotation.z = 0.62
  for (let i = 0; i < 4; i++) {
    const blade = group(rotor)
    blade.rotation.z = (i * PI) / 2
    box(blade, 0x883b1d, 0, 1.07, 0, 0.15, 2.14, 0.14)
    box(blade, cream, 0.24, 1.45, 0, 0.45, 1.35, 0.105)
    for (let j = 0; j < 4; j++) box(blade, 0xf19530, 0.24, 0.87 + j * 0.39, 0.046, 0.47, 0.084, 0.074)
  }
  ball(rotor, 0xffb414, 0, 0, 0.07, 0.51)
  return rotor
}
export function farm(scene, p, hills, actors, stage = 0, accent) {
  hills = hills || stage === 4 || stage === 8
  const time = terrain(scene, hills)
  const sails = hills ? windmill(p, -3.32, -10.07, actors) : null
  if (!hills) {
    const home = group(p)
    barn(home, -3.32, -10.07)
    if (accent)
      home.traverse((o) => {
        if ([red, 0xf73a28, 0xcf2e27, 0xae2622, 0xb11f22].includes(o.tint?.getHex())) o.tint.setHex(accent)
      })
  }
  tree(p, 0.67, -9.41, 0.815)
  fence(p, -0.04, -9.037, 4.64, -4.53, 4)
  fence(p, -8.73, 2.1, -3.65, 4.62, 4)
  fence(p, -3.65, 4.62, -4.95, 8.35, 3)
  marketFence(p)
  for (const [x, z, r] of [
    [-7.3, -1.96, 1.13],
    [-4.53, 3.68, 1.14],
    [-5.65, 8.52, 1.18],
    [4.39, -2.36, 1.075],
    [9.35, 7.65, 1.18],
    [8.6, 1.96, 1.14],
    [3.25, 16.3, 1.18],
    [-9.14, 7, 1.6],
    [-8, -7, 1.33],
    [9.59, 10.46, 1.26],
    [-11, 3.3, 1.1],
    [12, 7, 1.3],
    [-1.2, -14, 1.2],
    [-7.68, -12.1, 1.4],
  ])
    tree(p, x, z, r, hills && Math.abs(x) < 8)
  for (let i = -25; i < 17; i++) {
    const z = i * 0.693
    ball(
      p,
      [0x8f8582, 0xacabaa, 0xbab4ac][Math.floor(rand() * 3)],
      shore(z) - 0.08,
      0.05,
      z,
      0.53 + rand() * 0.421,
      0.42 + rand() * 0.41,
      0.72 + rand() * 0.29,
    )
  }
  for (const [x, z, r, a] of [
    [2.93, -8.948, 0.393, 1.37],
    [3.57, -8.34, 0.317, -0.6],
    [5.06, -6.27, 0.334, -2.4],
    [5.79, -7.11, 0.381, -1.23],
    [7.12, -4.057, 0.365, 1.459],
    [4.713, -10.65, 0.43, 0.45],
    [1.55, -11.85, 0.29, -0.13],
  ]) {
    lily(p, x, z, r, a)
  }
  for (const [x, z, size] of [
    [1.13, -9.61, 0.87],
    [-3.876, -8.212, 0.688],
    [-0.526, -10.834, 0.75],
    [3.548, -6.363, 0.79],
    [-4.827, -4.52, 0.923],
    [5.452, 2.21, 0.97],
    [-1.421, 8.35, 0.52],
    [-4.73, 2.385, 0.73],
    [0.22, -9.68, 0.74],
    [0.612, -8.64, 0.52],
  ])
    clump(p, x, z, size)
  for (const [x, z] of [
    [-0.66, -8.112],
    [2.5, -5.11],
    [-3.44, -2.4],
    [-2.52, 2.92],
    [-4.92, 1.935],
    [-6.63, -3.1],
    [0.12, 6.51],
    [4.3, 5.7],
    [-7.37, 4.4],
    [2.04, 8.73],
    [1.6, -7.3],
  ]) {
    flower(p, x, z, 1.13)
  }
  for (let i = 0; i < 520; i++) {
    const x = rand() * 22 - 11,
      z = rand() * 19 - 9
    if (
      x > shore(z) - 0.152 ||
      Math.hypot(x, z - 1) < 3.27 ||
      (z > 0 && Math.abs(x - 0.76 * z + 0.7) < 2.861) ||
      (z < 0 && Math.abs(x + 1.29 - 0.196 * z) < 1.55 && z > -5.77) ||
      Math.abs(x + Math.sin(z * 0.54)) < 1.702 ||
      Math.hypot(x + 2.1, z + 5.57) < 2.78
    )
      continue
    for (let a = -1; a <= 1; a++)
      ball(
        p,
        a ? 0x81b92c : 0xa3ce29,
        x + a * 0.062,
        0.03,
        z,
        0.077,
        0.11 + rand() * 0.169,
        0.069,
      ).rotation.z = -a * 0.74
  }
  const plots = garden(p)
  stall(p, hills, accent)
  p.traverse((o) => {
    if (
      o.tint &&
      [wood, edge, 0xc67735, 0xc16c29, 0xac581f, 0x9c501b, 0xee9b43, 0xae2622, 0xcf2e27].includes(
        o.tint.getHex(),
      )
    )
      o.finish = 'wood'
  })
  return { time, plots, sails }
}

export { barn, tree, fence, flower }

export function garden(p) {
  const patch = group(p, bed.x, 0, bed.z)
  patch.rotation.y = bed.angle
  shade(patch, 0, 0.12, 6.87, 4.836, 0.009, 0.63)
  box(patch, 0x793d21, 0, 0.163, 0, 4.35, 0.408, 3.544, 0.155)
  for (const s of sides) {
    box(patch, wood, 0, 0.207, s * 1.799, 4.47, 0.392, 0.184)
    box(patch, edge, s * 2.19, 0.219, 0, 0.155, 0.411, 3.702)
    for (const k of sides) box(patch, edge, k * 2.177, 0.238, s * 1.795, 0.288, 0.502, 0.298)
  }
  const plots = []
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * 0.845
    ball(patch, 0x85401f, x, 0.276, 0, 1.062, 0.61, 3.498).finish = 'earth'
    for (let j = 0; j < 4; j++) {
      const z = (j - 1.5) * 0.823
      ball(patch, 0x58240d, x, 0.516, z, 0.471, 0.146, 0.461)
      for (let k = 0; k < 6; k++) {
        const a = rand() * TAU
        ball(
          patch,
          k % 2 ? 0xbd6c36 : 0x97411c,
          x + 0.292 * Math.sin(a),
          0.502,
          z + 0.292 * Math.cos(a),
          0.035 + rand() * 0.068,
          0.064,
          0.071,
        )
      }
      plots.push(plotAt(i * 4 + j))
    }
  }
  return plots
}
export { stall, lily, clump }
