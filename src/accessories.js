import { exchange } from './exchange.js'
import { group, ball, box, cyl, ring, lathe, line, TAU, PI } from './toys.js'
const sides = [-1, 1]
const red = 0xe91e2d
function gloss(o) {
  o.finish = 'gloss'
  return o
}
function strawHat(g) {
  const straw = lathe(g, 0xffbc53, 0, 0, 0, [
    [0, -0.071],
    [0.48, -0.061],
    [0.65, -0.04],
    [0.752, -0.019],
    [0.767, 0.008],
    [0.745, 0.039],
    [0.633, 0.068],
    [0.543, 0.083],
    [0.509, 0.199],
    [0.47, 0.286],
    [0.403, 0.352],
    [0.31, 0.397],
    [0.18, 0.426],
    [0, 0.439],
  ])
  straw.finish = 'straw'
  ring(g, 0xffcb69, 0, 0.005, 0, 0.747, 0.031)
  // Binding on the brim, and an actual raised ribbon with folded ends.
  for (let i = 0; i < 64; i++) {
    const a = (TAU * i) / 64
    const thread = ball(g, 0xffda83, 0.753 * Math.sin(a), 0.008, 0.753 * Math.cos(a), 0.012, 0.063, 0.055)
    thread.rotation.set(0, a, -0.24, 'YXZ')
  }
  lathe(g, red, 0, 0, 0, [
    [0.519, 0.071],
    [0.546, 0.077],
    [0.538, 0.118],
    [0.504, 0.216],
    [0.49, 0.227],
    [0.47, 0.227],
  ])
  ring(g, 0xf43837, 0, 0.216, 0, 0.493, 0.012)
  const ribbon = group(g, -0.435, 0.154, 0.318)
  ribbon.rotation.y = -0.814
  ribbon.scale.setScalar(1.19)
  for (const s of sides) {
    const loop = group(ribbon, 0.045 * s, 0, 0.04)
    loop.rotation.z = s * 0.29
    const fold = lathe(loop, red, 0, 0, 0, [
      [0, 0],
      [0.056, 0.004],
      [0.119, 0.155],
      [0.118, 0.18],
      [0.095, 0.185],
      [0.045, 0.055],
      [0, 0.05],
    ])
    fold.rotation.z = (-s * Math.PI) / 2
    fold.scale.z = 0.53
    box(ribbon, 0xc71b2b, s * 0.16, -0.134, 0.05, 0.135, 0.257, 0.056, 0.025).rotation.z = s * 0.69
  }
  box(ribbon, 0xff2c2d, 0, 0, 0.09, 0.133, 0.16, 0.111, 0.048)
}

function woodenCrate(pack) {
  box(pack, 0x743410, 0, -0.034, 0, 1.18, 0.619, 0.572)
  for (const s of sides) {
    for (let n = -1; n <= 1; n++) {
      box(pack, 0xc16c29, 0, n * 0.202, s * 0.27, 1.213, 0.199, 0.073, 0.018).finish = 'wood'
      box(pack, 0xdc863a, s * 0.604, n * 0.202, 0, 0.066, 0.199, 0.553, 0.012).finish = 'wood'
      for (const k of sides) gloss(ball(pack, 0xffb848, s * 0.65, n * 0.202, k * 0.214, 0.04, 0.05, 0.05))
    }
    box(pack, 0xe29b49, s * 0.552, 0, 0.314, 0.091, 0.636, 0.052, 0.009)
    for (const n of sides) gloss(ball(pack, 0xffb848, s * 0.553, n * 0.225, 0.347, 0.052, 0.052, 0.032))
  }
}
const gold = 0xffb019,
  lemon = 0xffeb73,
  navy = 0x20234f

function star(parent, x, y, z, size, color = lemon) {
  const g = group(parent, x, y, z)
  for (let i = 0; i < 5; i++) {
    const point = group(g)
    point.rotation.z = (i * TAU) / 5
    cyl(point, color, 0, size * 0.35, 0, size * 0.44, size * 1.25, 0.04, 8)
  }
  return g
}
function sprout(g) {
  ball(g, 0xe83139, 0, 0.063, 0, 1.12, 0.864, 1.08).finish = 'denim'
  ball(g, 0xce182a, 0, 0.024, 0.37, 1.04, 0.126, 1.02).rotation.x = 0.1
  ring(g, 0xac1a32, 0, 0.008, 0, 0.529, 0.026)
  ball(g, 0xffc326, 0, 0.49, 0, 0.156, 0.096, 0.156)
  for (const s of sides) {
    const leaf = ball(g, s === 1 ? 0x4ab537 : 0x96dc31, s * 0.116, 0.604, 0, 0.364, 0.13, 0.19)
    leaf.rotation.z = s * 0.62
  }
  ball(g, 0xfff2d4, 0, 0.231, 0.493, 0.29, 0.28, 0.078).rotation.x = -0.44
  star(g, 0, 0.227, 0.54, 0.116, gold).rotation.x = -0.44
}
function beanie(g) {
  ball(g, 0x1e85da, 0, 0.139, 0, 1.07, 0.864, 1.04).finish = 'denim'
  ball(g, 0xfffcdf, 0, 0.614, 0, 0.312)
  for (let i = 0; i < 32; i++) {
    const a = (TAU * i) / 32
    ball(g, 0x4ac6fa, 0.512 * Math.sin(a), 0.073, 0.512 * Math.cos(a), 0.14, 0.238, 0.14)
  }
  ring(g, 0xeafcff, 0, 0.26, 0, 0.497, 0.034)
  ring(g, 0xff5541, 0, 0.324, 0, 0.475, 0.034)
  box(g, 0xad4b23, 0, 0.065, 0.586, 0.225, 0.148, 0.038, 0.018)
  star(g, 0, 0.063, 0.612, 0.065)
}
function wizard(g) {
  ball(g, 0x413098, 0, 0.02, 0, 1.56, 0.156, 1.56)
  ring(g, 0x8255df, 0, 0.025, 0, 0.758, 0.034)
  lathe(g, 0x5936b9, 0, 0, 0, [
    [0, 0],
    [0.57, 0.026],
    [0.464, 0.29],
    [0.3, 0.57],
    [0.165, 0.752],
    [0.09, 0.793],
    [0, 0.8],
  ])
  ring(g, gold, 0, 0.132, 0, 0.525, 0.05)
  ring(g, lemon, 0, 0.186, 0, 0.504, 0.017)
  for (let i = 0; i < 7; i++) {
    const a = (i * TAU) / 7
    const gem = star(g, 0.415 * Math.sin(a), 0.35, 0.415 * Math.cos(a), 0.106)
    gem.rotation.set(-0.53, a, 0.18, 'YXZ')
  }
  star(g, 0, 0.867, 0, 0.193, gold)
}
function crown(g) {
  gloss(cyl(g, gold, 0, 0.09, 0, 0.403, 0.177, 1.08))
  for (const y of [0, 0.163]) gloss(ring(g, lemon, 0, y, 0, 0.417, 0.034))
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8,
      spike = group(g, 0.395 * Math.sin(a), 0.17, 0.395 * Math.cos(a))
    spike.rotation.y = a
    const h = i % 2 ? 0.185 : 0.32
    gloss(cyl(spike, gold, 0, h / 2, 0, 0.18, h, 0.05, 4)).scale.z = 0.133
    gloss(ball(spike, lemon, 0, h, 0, 0.099))
    gloss(box(spike, i % 2 ? 0x00c5e0 : 0xe60e56, 0, -0.077, 0.042, 0.105, 0.105, 0.072, 0.022)).rotation.z =
      PI / 4
  }
  return (t) => {
    g.position.y = 0.045 * Math.sin(t * 3)
  }
}

// The visible back of each pack faces -Z. Straps and the cargo anchor stay with the hero.
function ladybug(g) {
  box(g, navy, 0, 0, 0.05, 0.996, 0.67, 0.444, 0.2)
  ball(g, navy, 0, 0.236, -0.126, 0.598, 0.352, 0.343)
  for (const s of sides) {
    gloss(ball(g, 0xfa2335, s * 0.239, -0.064, -0.116, 0.505, 0.61, 0.45)).rotation.z = s * 0.126
    for (const [x, y, z] of [
      [0.205, 0.07, -0.32],
      [0.351, -0.071, -0.317],
      [0.183, -0.192, -0.313],
    ])
      ball(g, navy, s * x, y, z, 0.139, 0.14, 0.053)
    ball(g, 0xfffceb, s * 0.105, 0.278, -0.274, 0.115)
    ball(g, navy, s * 0.113, 0.271, -0.321, 0.062)
    line(
      g,
      navy,
      [
        [s * 0.158, 0.336, -0.086],
        [s * 0.21, 0.466, -0.106],
        [s * 0.302, 0.489, -0.123],
      ],
      0.02,
    )
    ball(g, gold, s * 0.304, 0.489, -0.124, 0.092)
  }
}
function jet(g) {
  box(g, navy, 0, 0, 0, 1.02, 0.57, 0.387, 0.096)
  box(g, 0x389fed, 0, 0.022, -0.151, 0.562, 0.543, 0.213, 0.066)
  star(g, 0, 0.009, -0.296, 0.204, gold)
  const flames = []
  for (const s of sides) {
    const tank = group(g, 0.417 * s, 0, -0.036)
    gloss(ball(tank, red, 0, 0.221, 0, 0.355, 0.47, 0.355))
    cyl(tank, 0xe2f3ff, 0, -0.002, 0, 0.18, 0.481)
    for (const y of [-0.224, 0.215]) ring(tank, 0x4562a1, 0, y, 0, 0.184, 0.023)
    cyl(tank, navy, 0, -0.282, 0, 0.167, 0.091, 0.8)
    flames.push(ball(tank, gold, 0, -0.39, 0, 0.19, 0.25, 0.19))
  }
  return (t) =>
    flames.forEach((f, i) => {
      f.scale.y = 0.25 + 0.095 * Math.sin(23 * t + i)
    })
}
function reef(g) {
  box(g, 0x09adce, 0, 0, 0, 1.09, 0.583, 0.484, 0.085)
  for (const y of [-0.299, 0.299]) {
    box(g, 0x12607a, 0, y, 0, 1.161, 0.114, 0.559, 0.046)
    box(g, 0xffbd3b, 0, y * 1.09, 0, 1.167, 0.048, 0.565, 0.024)
  }
  for (const s of sides) {
    for (let i = 0; i < 3; i++)
      ball(
        g,
        i % 2 ? 0xb4e62c : 0x2ccc74,
        s * (0.42 - 0.064 * i),
        -0.15,
        -0.246,
        0.065,
        0.36 - i * 0.06,
        0.075,
      ).rotation.z = s * (i - 1) * 0.39
    for (let i = 0; i < 3; i++)
      ball(g, 0xc0fbff, s * (0.38 - 0.063 * i), 0.04 + i * 0.076, -0.251, 0.063 - i * 0.01)
  }
  const fish = group(g, 0, 0.01, -0.286)
  ball(fish, 0xff7309, 0, 0, 0, 0.416, 0.273, 0.129)
  ball(fish, 0xfff9d6, 0.044, 0, 0, 0.097, 0.275, 0.14)
  for (const s of sides) ball(fish, 0xff9222, 0.209, s * 0.045, 0, 0.18, 0.097, 0.088).rotation.z = s * 0.735
  ball(fish, navy, -0.119, 0.022, -0.059, 0.064)
  return (t) => {
    fish.position.x = 0.076 * Math.sin(t * 2)
    fish.position.y = 0.044 * Math.cos(t * 3)
    fish.rotation.z = 0.12 * Math.sin(t * 4)
  }
}

function frames(g, id) {
  const color = id === 'round' ? 0x653528 : id === 'hearts' ? 0xfc2957 : navy
  const bridge = line(
    g,
    color,
    [
      [-0.093, 0, 0],
      [0, 0.054, 0.03],
      [0.093, 0, 0],
    ],
    0.023,
  )
  bridge.position.z = 0.032
  for (const s of sides) {
    line(
      g,
      color,
      [
        [s * 0.411, 0.032, -0.039],
        [s * 0.574, 0.027, -0.224],
        [s * 0.616, 0.014, -0.541],
      ],
      0.021,
    )
    const lens = group(g, s * 0.254, 0, 0)
    lens.rotation.y = s * 0.224
    if (id === 'round') {
      ring(lens, color, 0, 0, 0, 0.184, 0.024).rotation.x = 0
      ball(lens, gold, 0.191 * s, 0.022, 0, 0.059)
    } else {
      if (id === 'shades') {
        box(lens, navy, 0, 0, 0, 0.416, 0.307, 0.084, 0.042)
        gloss(box(lens, 0x193e73, 0, 0, 0.032, 0.362, 0.258, 0.054, 0.025))
        box(lens, 0x31c3fb, 0, 0.131, 0.034, 0.412, 0.04, 0.055, 0.018)
      } else {
        for (const k of sides)
          gloss(ball(lens, color, 0.068 * k, 0, 0, 0.246, 0.408, 0.107)).rotation.z = -k * 0.656
      }
      for (const i of [0, 1])
        box(
          lens,
          0xfff7dc,
          -0.106 + i * 0.068,
          0.048,
          0.062,
          0.029,
          0.124 - i * 0.059,
          0.015,
          0.007,
        ).rotation.z = -0.49
    }
  }
}

const spectrum = [0xff3461, 0xff9a0a, 0xffdf17, 0x52e76a, 0x24bdff, 0xa964fd]
function effect(g, id) {
  const particles = []
  if (id === 'rainbow') {
    for (const [i, c] of spectrum.entries()) {
      const arc = group(g)
      for (let j = 0; j < 7; j++) {
        const a = j * 0.127
        ball(arc, c, Math.sin(a), 0, Math.cos(a), 0.141 - j * 0.014)
      }
      particles.push(arc)
    }
    return (t) =>
      particles.forEach((arc, i) => {
        arc.rotation.y = (i * TAU) / 6 - t * 2.2
        arc.position.y = 0.154 + 0.065 * Math.sin(t * 4 + i)
      })
  }
  for (let i = 0; i < (id === 'spark' ? 12 : 4); i++) {
    const p = group(g)
    if (id === 'spark') {
      for (const a of [0, PI / 2])
        ball(p, i % 2 ? lemon : 0xfffce4, 0, 0, 0, 0.068, 0.297, 0.068).rotation.z = a
      ball(p, gold, 0, 0, 0, 0.113)
    } else {
      ball(p, navy, 0, 0, 0, 0.052, 0.168, 0.052)
      for (const s of sides) {
        const wing = group(p)
        ball(wing, i % 2 ? 0xf23888 : 0x7d50ef, s * 0.088, 0.044, 0, 0.162, 0.204, 0.059).rotation.z =
          -s * 0.622
        ball(wing, i % 2 ? 0xffab29 : 0x21dfff, s * 0.069, -0.041, 0, 0.133, 0.125, 0.043)
        ball(wing, 0xfff7da, s * 0.118, 0.071, 0.029, 0.042)
      }
    }
    particles.push(p)
  }
  return (t) =>
    particles.forEach((p, i) => {
      const a = i * 2.4 + t
      if (id === 'spark') {
        const v = (t * 0.57 + i * 0.382) % 1
        p.position.set(Math.sin(a) * 0.998, v * 2.46, Math.cos(a) * 0.99)
        p.scale.setScalar(0.024 + Math.sin(v * PI))
        p.rotation.y = -a
      } else {
        p.position.set(Math.cos(a) * 0.976, 1.26 + 0.73 * Math.sin(2 * a), 0.99 * Math.sin(a))
        p.rotation.z = 0.37 * Math.cos(a)
        p.children[1].rotation.y = 1.02 * Math.sin(t * 15 + i)
        p.children[2].rotation.y = -p.children[1].rotation.y
      }
    })
}
function orbit(pack) {
  box(pack, 0x174782, 0, 0, 0.03, 0.95, 0.622, 0.377, 0.115)
  box(pack, 0xecfcff, 0, 0, -0.078, 0.717, 0.589, 0.393, 0.092)
  const badge = group(pack, 0, 0.019, -0.267)
  ball(badge, navy, 0, 0, 0, 0.433, 0.433, 0.067)
  for (let i = -2; i <= 2; i++) {
    const r = Math.sqrt(0.166 ** 2 - (i * 0.063) ** 2)
    line(
      badge,
      i > 0 ? 0x8cffa7 : 0x1ce8f8,
      [
        [r, i * 0.063 + 0.038, -0.045],
        [0, i * 0.063 + 0.016, -0.05],
        [-r, i * 0.063 - 0.056, -0.045],
      ],
      0.021,
    )
  }
  for (const s of sides) {
    const tank = group(pack, 0.461 * s, 0, 0)
    gloss(ball(tank, 0x1684e2, 0, 0, 0, 0.293, 0.749, 0.293))
    cyl(tank, 0xf5ffff, 0, 0, 0, 0.153, 0.416)
    for (const k of sides) ring(tank, 0x13dfe9, 0, k * 0.207, 0, 0.144, 0.024)
  }
}
const designs = {
  exchange,
  orbit,
  straw: strawHat,
  sprout,
  beanie,
  wizard,
  crown,
  crate: woodenCrate,
  ladybug,
  jet,
  reef,
  round: frames,
  hearts: frames,
  shades: frames,
  spark: effect,
  wings: effect,
  rainbow: effect,
}
export function accessory(parent, id) {
  return designs[id]?.(parent, id)
}

export function dress(root, head, look, character) {
  const duck = character === 'duck'
  const cat = character === 'jupiter'
  const penguin = character === 'penguin'
  const valley = character === 'valley'
  const hat = group(head)
  const straw = look.hats === 'straw'
  const hatHeight = {
    duck: 0.316,
    penguin: 0.36,
    valley: 0.284,
    jupiter: 0.339,
    bonk: 0.389,
    phantom: 0.365,
    popcat: 0.348,
    solana: 0.436,
    helius: 0.419,
    magicblock: 0.346,
    orca: 0.444,
    raydium: 0.447,
    'ecosystem-call': 0.519,
    claynosaurz: 0.412,
    dogwifhat: 0.405,
    'kumeka-team': 0.383,
    superteam: 0.464,
    simon: 0.454,
    'honey-bear': 0.437,
    'banana-scout': 0.465,
    meteora: 0.419,
  }
  const crownHeight = {
    duck: 0.49,
    penguin: 0.53,
    valley: 0.363,
    jupiter: 0.71,
    bonk: 0.71,
    phantom: 0.532,
    popcat: 0.485,
    solana: 0.499,
    helius: 0.528,
    magicblock: 0.447,
    orca: 0.564,
    raydium: 0.542,
    'ecosystem-call': 0.618,
    claynosaurz: 0.518,
    dogwifhat: 0.516,
    'kumeka-team': 0.472,
    superteam: 0.55,
    simon: 0.546,
    'honey-bear': 0.535,
    'banana-scout': 0.557,
    meteora: 0.522,
  }
  const y = (look.hats === 'crown' ? crownHeight : hatHeight)[character]
  hat.rotation.y = straw ? -0.412 : 0
  hat.scale.setScalar(valley || character === 'bonk' ? 0.953 : 1.058)
  if (straw && duck) hat.scale.y = 1.134
  hat.position.z = straw ? -0.089 : -0.021
  const animateHat = accessory(group(hat), look.hats)
  const glasses = group(head, 0, duck ? 0.009 : 0.093, duck ? 0.622 : 0.61)
  if (character === 'meteora') {
    glasses.position.set(0, 0.064, 0.647)
    glasses.scale.setScalar(1.077)
  } else if (character === 'banana-scout') {
    glasses.position.set(0, 0.065, 0.731)
    glasses.scale.setScalar(1.015)
  } else if (character === 'honey-bear') {
    glasses.position.set(0, 0.08, 0.699)
    glasses.scale.setScalar(1.037)
  } else if (character === 'simon') {
    glasses.position.set(0, 0.036, 0.616)
    glasses.scale.setScalar(1.014)
  } else if (character === 'superteam') {
    glasses.position.set(0, 0.024, 0.743)
    glasses.scale.setScalar(1.13)
  } else if (character === 'kumeka-team') {
    glasses.position.set(0, 0.142, 0.509)
    glasses.rotation.x = -0.294
    glasses.scale.setScalar(0.82)
  } else if (character === 'dogwifhat') {
    glasses.position.set(0, 0.065, 0.744)
    glasses.rotation.x = -0.15
    glasses.scale.setScalar(1.13)
  } else if (character === 'claynosaurz') {
    glasses.position.set(0, 0.106, 0.808)
    glasses.rotation.x = -0.18
    glasses.scale.setScalar(1.13)
  } else if (character === 'raydium') {
    glasses.position.set(0, -0.033, 0.756)
    glasses.scale.setScalar(1.18)
  } else if (character === 'orca') {
    glasses.position.set(0, -0.02, 0.795)
    glasses.scale.setScalar(1.17)
  } else if (character === 'magicblock') {
    glasses.position.set(0, -0.02, 0.634)
  } else if (character === 'helius') {
    glasses.position.set(0, 0.05, 0.676)
    glasses.scale.setScalar(1.09)
  } else if (character === 'ecosystem-call') {
    glasses.position.set(0, 0.061, 0.667)
    glasses.scale.setScalar(1.09)
  } else if (character === 'solana') {
    glasses.position.set(0, 0.012, 0.707)
    glasses.scale.setScalar(1.13)
  } else if (character === 'phantom' || character === 'popcat') {
    glasses.position.set(0, character === 'phantom' ? 0 : 0.052, 0.667)
    glasses.scale.setScalar(1.13)
  } else if (penguin) {
    glasses.position.set(0, -0.005, 0.621)
    glasses.scale.setScalar(1.04)
  } else if (valley) {
    glasses.position.set(0, -0.092, 0.597)
    glasses.scale.set(0.925, 0.908, 0.902)
  } else if (cat) {
    glasses.position.set(0, 0.01, 0.677)
    glasses.scale.set(1.055, 1.14, 1)
  } else if (!duck) glasses.scale.set(0.86, 0.87, 1)
  accessory(glasses, look.glasses)
  const animateEffect = accessory(group(root), look.effects)
  return (t, phase, motion) => {
    hat.rotation.x = (straw ? -0.135 : 0) + 0.039 * motion * Math.sin(phase * 2 - 0.38)
    hat.rotation.z = (straw ? 0.135 : 0) + motion * 0.027 * Math.sin(phase - 0.34)
    hat.position.y = y + 0.025 * motion * Math.sin(phase - 0.4) ** 2
    animateHat?.(t)
    animateEffect?.(t)
  }
}
