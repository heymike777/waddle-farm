import { MathUtils, TorusGeometry } from 'three'
import { solanaBot } from './solana.js'
import { ball, box, cyl, geometry, group, line, part, ring } from './toys.js'

const sides = [-1, 1]
const ink = 0x191435
const cream = 0xfff4d2
const gold = 0xffab26
const mint = 0x25ffbe
const purple = 0x944aff

function light(node) {
  node.finish = 'aether'
  return node
}

function liveSign(head) {
  const sign = group(head, 0, 0.486, 0.496)
  box(sign, ink, 0, 0, 0, 0.672, 0.235, 0.129, 0.057)
  light(box(sign, 0xff2856, 0, 0, 0.053, 0.622, 0.193, 0.053, 0.026))
  light(ball(sign, cream, -0.232, 0, 0.081, 0.076))
  // The lettering stays sharp on the rotating set without a font or texture atlas.
  function stroke(x, y, w, h, angle = 0) {
    light(box(sign, 0xffffff, x, y, 0.083, w, h, 0.012, 0.005)).rotation.z = angle
  }
  stroke(-0.141, 0, 0.026, 0.123)
  stroke(-0.115, -0.049, 0.078, 0.025)
  stroke(-0.039, 0, 0.026, 0.123)
  for (const s of sides) stroke(0.055 + 0.021 * s, 0, 0.026, 0.125, -s * 0.337)
  stroke(0.157, 0, 0.026, 0.123)
  for (const y of [-0.049, 0, 0.049]) stroke(0.195, y, 0.092, 0.025)
  return sign
}

function television(head, bare) {
  box(head, gold, 0, 0, -0.04, 1.505, 1.113, 1.035, 0.213)
  box(head, cream, 0, -0.01, 0.331, 1.516, 1.084, 0.368, 0.17)
  box(head, ink, 0, -0.035, 0.449, 1.372, 0.892, 0.283, 0.141)
  box(head, 0x151136, 0, -0.031, 0.528, 1.301, 0.817, 0.163, 0.081).finish = 'display'
  const sign = liveSign(head)
  const aerial = group(head, 0, 0.522, -0.08)
  if (bare) {
    ball(aerial, ink, 0, 0, 0, 0.397, 0.219, 0.366)
    for (const s of sides) {
      const rod = group(aerial)
      rod.rotation.z = -s * 0.665
      cyl(rod, ink, 0, 0.337, 0, 0.029, 0.535)
      cyl(rod, cream, 0, 0.448, 0, 0.032, 0.107)
      ball(rod, s < 0 ? purple : mint, 0, 0.583, 0, 0.198).finish = 'gloss'
    }
  }
  const eyes = sides.map((s) => {
    const dial = group(head, s * 0.74, 0.053, -0.058)
    dial.rotation.z = (-s * Math.PI) / 2
    cyl(dial, ink, 0, 0, 0, 0.276, 0.143)
    cyl(dial, cream, 0, 0.095, 0, 0.227, 0.085)
    cyl(dial, purple, 0, 0.146, 0, 0.172, 0.074)
    light(box(dial, mint, 0, 0.184, 0, 0.24, 0.024, 0.041, 0.012)).rotation.y = 0.56
    const eye = group(head, 0.265 * s, 0.007, 0.615)
    light(ball(eye, mint, 0, 0, 0, 0.145, 0.237, 0.039))
    light(ball(eye, 0xffffff, -0.019, 0.052, 0.019, 0.061))
    for (const x of [-1, 0, 1]) {
      const cheek = light(
        box(head, 0xff78ad, 0.389 * s + x * 0.045, -0.146, 0.615, 0.025, 0.065, 0.021, 0.01),
      )
      cheek.rotation.z = -0.37
    }
    return eye
  })
  for (let i = -2; i <= 2; i++) box(head, ink, i * 0.13, 0, -0.556, 0.061, 0.397, 0.023, 0.011)
  const smile = group(head, 0, -0.106, 0.619)
  light(
    line(
      smile,
      cream,
      [
        [-0.09, 0, 0],
        [0, -0.054, 0],
        [0.09, 0, 0],
      ],
      0.017,
    ),
  )
  for (const s of sides) light(ball(smile, cream, 0.09 * s, 0, 0, 0.034))
  const bars = Array.from({ length: 9 }, (_, i) => {
    const bar = group(head, (i - 4) * 0.051, -0.157, 0.618)
    light(box(bar, [0xb684ff, 0x77caff, mint][Math.floor(i / 3)], 0, 0, 0, 0.032, 0.176, 0.022, 0.011))
    return bar
  })
  return (t, step, talk) => {
    const blink = 1 - 0.925 * Math.max(0, Math.cos(2.26 * t + 1.54)) ** 320
    for (const eye of eyes) eye.scale.y = blink
    aerial.rotation.z = 0.11 * step + 0.143 * talk * Math.sin(16 * t)
    sign.scale.setScalar(1 + 0.079 * talk)
    smile.scale.setScalar(Math.max(0.001, 1 - talk))
    for (const [i, bar] of bars.entries()) {
      const level = 0.17 + 0.91 * Math.sin(16 * t + 0.827 * i) ** 2
      const size = Math.max(0.001, talk)
      bar.scale.set(size, size * level, size)
    }
  }
}

function microphone(shoulder) {
  const grip = group(shoulder, 0, -0.466, 0.016)
  const mic = group(grip, 0, 0, 0.121)
  cyl(mic, ink, 0, 0.042, 0, 0.061, 0.553, 1.38)
  ring(mic, mint, 0, -0.208, 0, 0.059, 0.012)
  cyl(mic, gold, 0, 0.248, 0, 0.105, 0.106)
  ball(mic, ink, 0, 0.434, 0, 0.341, 0.375, 0.341)
  for (let i = -2; i <= 2; i++) ring(mic, 0x7972a1, 0, 0.434 + i * 0.051, 0, 0.17 - i * i * 0.007, 0.009)
  return grip
}

function signal(body) {
  const arc = geometry('broadcast', () => new TorusGeometry(1, 0.082, 8, 24, 1.48))
  return sides.flatMap((s) =>
    [0, 1, 2].map((i) => {
      const wave = group(body)
      wave.rotation.z = (s < 0 ? Math.PI : 0) - 0.74
      const color = [mint, 0x55caff, 0xb451ff][i]
      light(part(wave, arc, color, 0, 0, 0))
      for (const a of [0, 1.48]) light(ball(wave, color, Math.cos(a), Math.sin(a), 0, 0.164))
      return { wave, s, i }
    }),
  )
}

export function ecosystemCall(parent, look) {
  return solanaBot(parent, look, 'ecosystem-call', (head, bare, arms) => {
    const screen = television(head, bare)
    const mic = microphone(arms[0].shoulder)
    const waves = signal(head)
    return {
      mic,
      waves,
      pose(t, step, talk) {
        screen(t, step, talk)
        const swing = -1.032 - 0.19 * step - 0.048 * Math.sin(t * 3)
        const lift = MathUtils.lerp(swing, -2.025, talk)
        const reach = -0.56 + 0.748 * talk
        arms[0].shoulder.rotation.set(lift, 0, reach, 'ZXY')
        mic.quaternion.copy(arms[0].shoulder.quaternion).invert()
        mic.rotateZ(0.241 - 0.888 * talk)
        mic.rotateX(0.244 + 0.282 * talk)
        arms[1].shoulder.rotation.z = MathUtils.lerp(
          arms[1].shoulder.rotation.z,
          1.923 + 0.141 * Math.sin(17 * t),
          talk,
        )
        for (const { wave, s, i } of waves) {
          const show = MathUtils.smoothstep(talk, i * 0.244, i * 0.244 + 0.44)
          wave.position.set(s * 0.838, 0.001, 0.123)
          wave.scale.setScalar(Math.max(0.001, show * (0.312 + i * 0.156)))
        }
      },
    }
  })
}
