import { MathUtils } from 'three'
import { accessory, dress } from './accessories.js'
import { harvestGesture } from './harvest-gesture.js'
import { ball, box, cyl, group, lathe, line, ring, shade } from './toys.js'

const sides = [-1, 1]
const ink = 0x211c39
const suit = 0x393259
const apricot = 0xffb18c
const sunset = [0xff881a, 0xff5944, 0xff367d, 0xc844ef, 0x7949ff]

function insignia(body) {
  const pin = group(body, 0, 0.919, 0.462)
  pin.rotation.x = -0.07
  cyl(pin, ink, 0, 0, 0, 0.247, 0.083, 1, 36).rotation.x = Math.PI / 2
  const mark = group(pin, 0, 0, 0.05)
  mark.rotation.z = Math.PI / 4
  for (const [i, color] of sunset.entries()) {
    const y = (2 - i) * 0.071
    const radius = Math.sqrt(0.18 ** 2 - y ** 2)
    const streak = i === 1 ? 0.063 : i === 3 ? 0.037 : 0
    box(mark, color, streak / 2, y, 0, 2 * radius + streak, 0.054, 0.034).finish = 'aether'
  }
  return pin
}

function gill(head, side, index) {
  const pivot = group(head, side * 0.536, 0.012, -0.034)
  const color = sunset[2 * index]
  const stalk = lathe(pivot, color, 0, 0, 0, [
    [0, -0.062],
    [0.072, 0],
    [0.11, 0.251],
    [0.105, 0.389],
    [0.076, 0.493],
    [0.037, 0.554],
    [0, 0.569],
  ])
  stalk.scale.z = 0.76
  for (const s of sides) {
    const barb = ball(pivot, color, s * 0.092, 0.367, 0, 0.104, 0.235, 0.112)
    barb.rotation.z = -s * 0.347
  }
  ball(pivot, [0xffe78a, 0xffb4cc, 0xd4a0ff][index], 0, 0.352, 0.073, 0.042, 0.248, 0.035)
  return pivot
}

function face(head) {
  ball(head, apricot, 0, 0, 0, 1.49, 1.154, 1.207)
  const eyes = sides.map((s) => {
    const eye = group(head, 0.29 * s, 0.012, 0.555)
    eye.rotation.y = 0.33 * s
    ball(eye, ink, 0, 0, 0, 0.216, 0.255, 0.113)
    ball(eye, 0xffffff, -0.031, 0.048, 0.051, 0.072).finish = 'aether'
    ball(eye, 0xffac69, 0.031, -0.054, 0.048, 0.042).finish = 'aether'
    const cheek = group(head, s * 0.423, -0.124, 0.481)
    cheek.rotation.set(0.247, s * 0.521, 0, 'YXZ')
    ball(cheek, 0xff6863, 0, 0, 0, 0.189, 0.092, 0.04)
    for (const x of [-0.035, 0.035]) ball(cheek, 0xffdfb8, x, 0.006, 0.017, 0.027, 0.027, 0.016)
    ball(head, 0xff8054, 0.116 * s, 0.255, 0.534, 0.061, 0.069, 0.029).rotation.x = -0.48
    return eye
  })
  ball(head, 0xff8054, 0, 0.307, 0.509, 0.091, 0.113, 0.039).rotation.x = -0.61
  line(
    head,
    ink,
    [
      [-0.155, -0.096, 0.585],
      [0, -0.153, 0.59],
      [0.155, -0.096, 0.585],
    ],
    0.016,
  )
  for (const s of sides) ball(head, ink, s * 0.155, -0.096, 0.585, 0.032)
  const smile = group(head, 0, -0.151, 0.579)
  ball(smile, ink, 0, -0.039, 0, 0.235, 0.173, 0.064)
  ball(smile, 0xff7b81, 0, -0.077, 0.028, 0.142, 0.076, 0.033)
  return { eyes, smile }
}

function shootingStar(body) {
  const meteor = group(body)
  ball(meteor, sunset[0], 0, 0, 0, 0.314).finish = 'aether'
  ball(meteor, 0xffe775, 0, 0, 0.045, 0.257).finish = 'aether'
  for (const angle of [0, Math.PI / 2]) {
    const ray = ball(meteor, 0xfffce5, 0, 0, 0.178, 0.069, 0.232, 0.035)
    ray.rotation.z = angle
    ray.finish = 'aether'
  }
  const trail = Array.from({ length: 12 }, (_, i) => {
    const mote = group(body)
    ball(mote, sunset[Math.floor(i / 3) + 1], 0, 0, 0, 0.238 - i * 0.017).finish = 'aether'
    return mote
  })
  // Evaluate the same path a little later for each fading piece of the tail.
  function fly(node, age) {
    const u = MathUtils.clamp(age / 0.55, 0, 1)
    node.position.set(1.038 + 0.476 * Math.sin(u * 2.21), 1.235 + u * 1.526, 0.437 + 0.148 * u)
    node.scale.setScalar(
      Math.max(0.001, MathUtils.smoothstep(u, 0, 0.17) * (1 - MathUtils.smoothstep(u, 0.73, 1))),
    )
    return u
  }
  return {
    meteor,
    animate(age) {
      const progress = fly(meteor, age)
      meteor.rotation.set(-0.4, 0, progress * 1.65)
      for (const [i, mote] of trail.entries()) fly(mote, age - 0.022 * (i + 1))
    },
  }
}

export function meteora(parent, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  const shadow = shade(base, 0, 0, 2.28, 1.49, 0.014, 0.53)
  ball(body, suit, 0, 0.881, 0, 1.006, 1.109, 0.954)
  ring(body, ink, 0, 0.632, 0, 0.411, 0.061)
  ring(body, sunset[3], 0, 0.643, 0, 0.464, 0.014)
  ring(body, 0xfe632f, 0, 1.294, 0, 0.425, 0.094)
  ring(body, 0xffb745, 0, 1.326, 0, 0.484, 0.026)
  const pin = insignia(body)
  const head = group(body, 0, 1.858, 0.061)
  const { eyes, smile } = face(head)
  const gills = sides.map((s) => [0, 1, 2].map((j) => gill(head, s, j)))
  const covered = look.hats && look.hats !== 'none' && look.hats !== 'crown'
  const arms = sides.map((s) => {
    const shoulder = group(body, s * 0.437, 1.103, 0.116)
    ball(shoulder, suit, 0, -0.154, 0, 0.335, 0.584, 0.343)
    ring(shoulder, sunset[1], 0, -0.287, 0, 0.139, 0.046)
    ring(shoulder, sunset[0], 0, -0.33, 0, 0.138, 0.023)
    ball(shoulder, apricot, 0, -0.461, 0.034, 0.309, 0.325, 0.327)
    ball(shoulder, apricot, -s * 0.129, -0.419, 0.12, 0.129, 0.171, 0.14)
    return { shoulder }
  })
  const boots = sides.map((s) => {
    const boot = group(body, 0.204 * s, 0.522, 0)
    ball(boot, suit, 0, -0.081, 0, 0.325, 0.422, 0.322)
    ball(boot, ink, 0, -0.18, 0.044, 0.354, 0.305, 0.428)
    ball(boot, sunset[0], 0, -0.254, 0.048, 0.357, 0.177, 0.445)
    return boot
  })
  const harness = group(body, 0, 1.073, -0.709)
  harness.scale.setScalar(0.89)
  const rack = group(body, 0, 1.611, -0.957)
  const pack = accessory(harness, look.backpacks)
  const wear = dress(root, head, look, 'meteora')
  const star = shootingStar(body)
  const gesture = harvestGesture({ lift: 0.2, hold: 0.46 })
  return {
    base,
    root,
    arms,
    harness,
    rack,
    meteor: star.meteor,
    collect: gesture.collect,
    animate(t, phase, motion, jump, turn) {
      const flare = gesture.amount(t)
      const beat = Math.sin(phase * 0.5) * motion
      const wave = Math.sin(3.43 * t)
      const roll = 0.044 * Math.sin(t * 2.7) - 0.165 * turn
      const lean = 0.272 * motion - 0.039 * flare
      const rise = 0.064 * wave + 0.097 * motion + 0.083 * flare + jump
      body.position.set(0.958 * roll, rise, -0.963 * lean)
      body.rotation.set(lean, 0.061 * beat, roll, 'YXZ')
      head.rotation.set(
        -0.374 - 0.206 * motion - 0.062 * flare,
        0.16 * turn + 0.079 * Math.sin(t * 1.8) + 0.213 * flare,
        -0.467 * roll - 0.098 * flare,
        'YXZ',
      )
      shadow.scale.x = 2.28 - 0.72 * rise
      smile.scale.setScalar(Math.max(0.001, flare))
      pin.scale.setScalar(1 + 0.119 * flare)
      const blink = 1 - 0.938 * Math.max(0, Math.sin(t * 2.35)) ** 372
      for (const [i, s] of sides.entries()) {
        eyes[i].scale.y = blink
        for (const [j, lobe] of gills[i].entries()) {
          const angle = 1.442 + (j - 1) * (covered ? 0.629 : 0.795) + (covered ? 0.171 : 0)
          lobe.rotation.set(
            -0.216 - 0.353 * motion,
            0,
            -s * (angle + 0.056 * Math.sin(4 * t - j) + 0.092 * (j - 1) * flare),
            'ZXY',
          )
          lobe.scale.y = 0.963 + 0.134 * flare + 0.044 * Math.cos(3 * t - j)
        }
        boots[i].rotation.set(0.157 + 0.769 * motion + s * (0.175 * wave + 0.421 * beat), 0.19 * s, s * 0.154)
        const lift = i === 1 ? flare : 0
        arms[i].shoulder.rotation.set(
          MathUtils.lerp(0.207 * beat * s + 0.163 * motion - 0.196, -0.48, lift),
          0,
          s * MathUtils.lerp(0.58 + 0.131 * wave + 0.459 * motion + 0.496 * jump, 1.752, lift),
          'ZXY',
        )
      }
      star.animate(gesture.elapsed(t) - 0.086)
      wear(t, phase, motion)
      pack?.(t)
    },
  }
}
