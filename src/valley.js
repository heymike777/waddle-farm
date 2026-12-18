import { valleyNames } from './catalog.js'
import * as T from 'three'
import { box, geometry, group, line, shade } from './toys.js'
import { accessory, dress } from './accessories.js'
import stitches from './ducks/stitches.js'
import oracle from './ducks/oracle.js'
import sol from './ducks/sol.js'
import blaze from './ducks/blaze.js'

const sides = [-1, 1]
const headPivot = new T.Vector3(0, 2.106, 0.054)
export const valley = {
  stitches: { name: valleyNames.stitches, data: stitches, plumage: 0x739980 },
  oracle: { name: valleyNames.oracle, data: oracle, plumage: 0x345998 },
  sol: { name: valleyNames.sol, data: sol, plumage: 0xe7dcd5 },
  blaze: { name: valleyNames.blaze, data: blaze, plumage: 0x302a31 },
}

// The sculpts include baked shadows. Lift the midtones before scene lighting,
// keeping dark outlines and the highlights on the eyes and clothes.
function brighten(value, average) {
  const c = T.MathUtils.clamp((value + 0.18 * (value - average)) / 255, 0, 1)
  return c + 0.64 * c * (1 - c)
}

// Sol's vertex paint includes a gray cast from the original render. Rebuild
// the material colors from its warm/cool regions, retaining a little shading.
const solTint = new T.Color()
function paintSol(color, point, cap, r, g, b) {
  const { x, y, z } = point
  const { smoothstep } = T.MathUtils
  if (y > 1.55 && r < 50) return color.setHex(0x291b32) // pupils
  // Keep the three original logo stripes.
  if (b > 200 && y > 1 && y < 1.5) return color.setRGB(r / 255, g / 255, b / 255, T.SRGBColorSpace)
  color.setHex(0xe4eeff).lerp(solTint.setHex(0xfffdf7), smoothstep(r, 90, 205))
  if (cap) {
    // The hat mask includes the white tuft tucked under the visor.
    const visor = y > 2.54 || (z > 0.48 && Math.abs(x) > 0.2 && y > 2.43)
    color.lerp(solTint.setHex(0xff6338), visor ? 1 : smoothstep(r - g, 30, 60))
  } else if (y < 0.4) {
    color.lerp(solTint.setHex(0xff6048), smoothstep(r - g, 8, 70))
  } else if (y < 0.79 && Math.abs(x) < 0.29) {
    color.lerp(solTint.setHex(0xffa51e), smoothstep(r - b, 12, 43))
  } else if (y < 1.6 && b > r) {
    color.lerp(solTint.setHex(0x515be2), smoothstep(b - r, 0, 30))
  } else if (y < 1.96 && z > 0.3) {
    const bill = 1 - smoothstep(y + Math.min(Math.abs(x), 0.3) * 0.34, 1.92, 1.98)
    color.lerp(solTint.setHex(0xffb422), bill * smoothstep(r - b, 20, 64))
  }
  return color.multiplyScalar(0.7 + 0.25 * smoothstep(Math.max(r, b), 90, 216))
}

// Decode once per fit.
function sculpt(id, replaceHat, tailJoint) {
  return geometry('ducktoys-' + id + '-' + replaceHat, () => {
    const { data, plumage } = valley[id]
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
    const view = new DataView(bytes.buffer)
    const count = view.getUint16(0, true)
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const bones = new Uint8Array(count * 4)
    const weights = new Uint8Array(count * 4)
    const color = new T.Color()
    const point = new T.Vector3()
    // 12 bytes per vertex: XYZ in ten-thousandths, sRGB, two joint
    // indices and a blend weight. Bit 7 marks the original hat or tuft.
    for (let i = 0, p = 2; i < count; i++, p += 12) {
      point
        .set(view.getInt16(p, true), view.getInt16(p + 2, true), view.getInt16(p + 4, true))
        .multiplyScalar(0.0001)
      let r = bytes[p + 6],
        g = bytes[p + 7],
        b = bytes[p + 8]
      const hat = (bytes[p + 9] & 128) !== 0
      if (replaceHat && hat) {
        point.sub(headPivot).setLength(0.556).add(headPivot)
        r = plumage >> 16
        g = (plumage >> 8) & 255
        b = plumage & 255
      }
      if (id === 'sol') paintSol(color, point, hat && !replaceHat, r, g, b)
      else {
        const average = (r + g + b) / 3
        color.setRGB(brighten(r, average), brighten(g, average), brighten(b, average), T.SRGBColorSpace)
      }
      point.toArray(positions, i * 3)
      color.toArray(colors, i * 3)
      bones[i * 4] = bytes[p + 9] & 127
      bones[i * 4 + 1] = bytes[p + 10]
      weights[i * 4] = bytes[p + 11]
      weights[i * 4 + 1] = 255 - bytes[p + 11]
      // Transfer only torso weight to the feather fan, fading to zero
      // before the hips, sleeves and neck of the original sculpt.
      if (bones[i * 4 + 1] === 0 && point.y > 0.72 && point.y < 1.53) {
        const fan =
          T.MathUtils.smoothstep(-point.z, 0.236, 0.368) *
          (1 - T.MathUtils.smoothstep(Math.abs(point.x), 0.111, 0.218))
        bones[i * 4 + 2] = tailJoint
        weights[i * 4 + 2] = Math.round(fan * weights[i * 4 + 1])
        weights[i * 4 + 1] -= weights[i * 4 + 2]
      }
    }
    const mesh = new T.BufferGeometry()
    mesh.setAttribute('position', new T.BufferAttribute(positions, 3))
    mesh.setAttribute('color', new T.BufferAttribute(colors, 3))
    mesh.setAttribute('skinIndex', new T.BufferAttribute(bones, 4))
    mesh.setAttribute('skinWeight', new T.BufferAttribute(weights, 4, true))
    mesh.setIndex(new T.BufferAttribute(new Uint16Array(bytes.buffer, 2 + count * 12), 1))
    mesh.computeVertexNormals()
    return mesh
  })
}

function arm(body, side, lower = false) {
  const shoulder = group(body, side * 0.25, lower ? 1.228 : 1.393, 0.017)
  return { shoulder, side, lower }
}

function poseArm({ shoulder, elbow, side, lower }, id, t, phase, motion, jump) {
  const swing = motion * Math.sin(phase) * side
  const lift = 0.022 * Math.sin(t * 3.1) + jump * 0.48
  if (id === 'oracle') {
    shoulder.rotation.set(
      0.05,
      (lower ? -0.34 : 0.38) * swing * side,
      side * (lift + (lower ? -0.19 : -0.34) * motion),
      'ZXY',
    )
  } else if (id === 'stitches') {
    shoulder.rotation.set(0.055 * Math.sin(t * 2.7 + side) + 0.27 * swing - lift, side * 0.064 * motion, 0)
  } else if (elbow) {
    // Let the forearm trail the step and flex as the hand comes forward.
    const sway = 0.04 * Math.sin(t * 2.8 + side)
    shoulder.rotation.set(0.49 * swing + sway, 0, side * (lift + 0.065 * motion), 'ZXY')
    elbow.rotation.x = motion * (0.18 * side * Math.sin(phase - 0.95) - 0.18) - jump * 0.65
  } else {
    shoulder.rotation.set(0.15 * swing, 0, side * (lift + 0.062 * motion))
  }
}

function leg(root, s) {
  const hip = group(root, s * 0.215, 0.807, 0)
  const shin = group(hip)
  shin.scale.y = 0.677
  const foot = group(hip, 0, -0.677, 0)
  return { hip, shin, foot }
}

export function valleyDuck(parent, id, look = { hats: 'none', backpacks: 'crate' }) {
  const base = group(parent),
    root = group(base),
    body = group(root)
  shade(base, 0, 0, 2.185, 1.492, 0.016, 0.59)
  const head = group(body)
  head.position.copy(headPivot)
  const wear = dress(root, head, look, 'valley')
  const arms = sides.map((s) => arm(body, s))
  if (id === 'sol') {
    for (const a of arms) {
      a.shoulder.position.set(a.side * 0.31, 1.36, 0.06)
      a.elbow = group(a.shoulder, a.side * 0.093, -0.175, 0)
    }
  }
  if (id === 'oracle') for (const s of sides) arms.push(arm(body, s, true))
  const feet = sides.map((s) => leg(root, s))
  const tail = group(body, 0, 0.96, -0.238)
  const joints = [
    body,
    head,
    ...feet.flatMap(({ shin, foot }) => [shin, foot]),
    ...arms.map((a) => a.shoulder),
    ...arms.map((a) => a.elbow).filter(Boolean),
    tail,
  ]
  const skin = new T.SkinnedMesh(
    sculpt(id, !!look.hats && look.hats !== 'none', joints.indexOf(tail)),
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 20, specular: 0x161212 }),
  )
  skin.castShadow = skin.receiveShadow = true
  if (id === 'sol') {
    // Soft fill under the visor and around the eyes, tinted by the paint.
    skin.material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `outgoingLight = mix(outgoingLight, diffuseColor.rgb, 0.38);
        #include <opaque_fragment>`,
      )
    }
  }
  skin.frustumCulled = false
  // The animation tree supplies the world matrices separately from the render scene.
  base.updateMatrixWorld(true)
  skin.bindMode = T.DetachedBindMode
  skin.bind(new T.Skeleton(joints))
  const exchange = look.backpacks === 'exchange'
  const harness = group(body)
  if (exchange) {
    // Match the rounded bag to the shoulder line and clear the tail feathers.
    harness.position.set(0, 1.345, -0.49)
    harness.scale.set(0.72, 0.65, 0.8)
    harness.rotation.x = 0.35
    for (const side of sides) {
      const x = side * 0.2
      const top = id === 'sol' ? 0.36 : 0.425
      line(
        harness,
        0x211c23,
        [
          [x, 0.23, 0.19],
          [x, top - 0.08, 0.32],
          [x, top - 0.01, 0.435],
          [x, top, 0.53],
          [x, top - 0.085, 0.59],
        ],
        0.047,
      )
    }
  } else {
    harness.position.set(0, 1.11, -0.581)
    harness.scale.set(0.847, 0.91, 0.93)
    if (look.backpacks !== 'none') box(harness, 0x543322, 0, 0, 0.288, 0.548, 0.469, 0.223, 0.054)
  }
  const backwardCap = exchange && id === 'blaze' && (!look.hats || look.hats === 'none')
  const animatePack = accessory(harness, look.backpacks)
  const rack = group(body, 0, 1.668, -0.846)
  return {
    skin,
    base,
    root,
    feet,
    rack,
    harness,
    arms,
    animate(t, phase, motion, jump, turn) {
      const pass = Math.cos(phase),
        step = Math.sin(phase),
        breath = Math.sin(t * 2.9)
      const bounce = 0.086 * motion * pass ** 2
      const rise = jump + bounce + 0.012 * breath
      const roll = 0.017 * Math.sin(t * 2) + 0.052 * motion * pass - 0.111 * turn
      const pitch = 0.079 * motion + 0.009 * breath
      body.rotation.set(pitch, -motion * 0.069 * step, roll, 'YXZ')
      body.position.set(0.66 * roll, rise, -pitch * 0.66)
      head.rotation.set(
        (backwardCap ? -0.247 : -0.443) - 0.058 * motion + 0.016 * breath,
        0.091 * Math.sin(t * 1.36) + 0.18 * turn,
        0.012 - 0.46 * roll,
        'YXZ',
      )
      const flick = Math.sin(15 * t) * Math.max(0, Math.sin(2.6 * t)) ** 4
      const wag = 0.18 * flick + 0.22 * motion * Math.sin(phase - 0.61) - 0.22 * turn
      tail.rotation.z = wag * (look.backpacks === 'none' ? 1 : 0.34)
      tail.rotation.x = 0.055 * breath + 0.08 * motion * pass - 0.31 * jump
      wear(t, phase, motion)
      animatePack?.(t)
      for (const a of arms) poseArm(a, id, t, phase, motion, jump)
      for (const [i, s] of sides.entries()) {
        const { hip, shin, foot } = feet[i]
        const lift = Math.max(0, s * pass) * motion
        const reach = s * (0.102 + motion * (0.459 * step - 0.102))
        const length = 0.807 + rise - (0.13 + jump + 0.266 * lift)
        const stride = Math.atan2(reach, length)
        hip.position.set(s * (0.215 + motion * 0.025 * lift), 0.807 + rise, 0)
        hip.rotation.x = -stride
        shin.scale.y = Math.hypot(reach, length)
        foot.position.y = -shin.scale.y
        foot.rotation.set(stride - 0.646 * lift * step * s, s * 0.053, 0)
      }
    },
  }
}
