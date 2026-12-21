import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, Matrix4, Sphere, Triangle, Vector3 } from 'three'
import { loadValley, valley, valleyDuck } from './src/valley.js'
import { jupiter } from './src/jupiter.js'
import { duck } from './src/duck.js'
import { bonk } from './src/bonk.js'
import { penguin } from './src/penguin.js'
import { phantom } from './src/phantom.js'
import { magicblock } from './src/magicblock.js'
import { orca } from './src/orca.js'
import { raydium } from './src/raydium.js'
import { claynosaurz } from './src/claynosaurz.js'
import { dogwifhat } from './src/dogwifhat.js'
import { simon } from './src/simon.js'
import { superteam } from './src/superteam.js'
import { kumekaTeam } from './src/kumeka-team.js'
import { ecosystemCall } from './src/ecosystem-call.js'
import { helius } from './src/helius.js'
import { okayBears } from './src/okay-bears.js'
import { smb } from './src/smb.js'
import { meteora } from './src/meteora.js'
import { solana } from './src/solana.js'
import { popcat } from './src/popcat.js'
import { catalog } from './src/wardrobe.js'
import { carrotStack } from './src/cargo.js'
import { harvestDelay } from './src/rules.js'
import { makeHero } from './src/studio.js'
await loadValley()

for (const { id, name } of catalog.characters) {
  test(name + ' keeps both arms continuous during a harvest streak', () => {
    const look = { hats: 'none', backpacks: 'crate' }
    const hero = makeHero(id, look)
    const pose = (actor, t) => {
      actor.animate(t, t * 14.6, 1, 0, Math.sin(t * 2))
      actor.base.updateMatrixWorld()
      return actor.arms.flatMap(({ shoulder, elbow }) =>
        (elbow ? [shoulder, elbow] : [shoulder]).map((joint) => joint.matrixWorld.clone()),
      )
    }
    // Sample both sides of each pickup at the same stride and turn.
    for (let i = 0; i < 15; i++) {
      const t = i * harvestDelay
      const before = pose(hero, t)
      hero.collect?.(t)
      assert.deepEqual(pose(hero, t), before, 'Pose jumped on pickup ' + (i + 1))
    }
    // A long row should allow the normal running motion to resume.
    const t = 14.5 * harvestDelay
    assert.deepEqual(pose(hero, t), pose(makeHero(id, look), t))
  })
}

const ducks = Object.entries(valley).map(([id, { name }]) => [
  name,
  (root, look) => valleyDuck(root, id, look),
  0.13,
])
const penguins = ['pudgy-blue', 'pudgy-pink', 'pengu'].map((id) => [
  id,
  (root, look) => penguin(root, id, look),
  0.115,
])
for (const [name, make, height] of [
  ...ducks,
  ...penguins,
  ['Helius', helius, 0.142],
  ['Solana', solana, 0.155],
  ['Eno · Ecosystem Call', ecosystemCall, 0.155],
  ['Claynosaurz', claynosaurz, 0.142],
  ['dogwifhat', dogwifhat, 0.142],
  ['Kumeka Team', kumekaTeam, 0.103],
  ['Superteam', superteam, 0.142],
  ['Simon', simon, 0.148],
  ['Okay Bears', okayBears, 0.152],
  ['SMB', smb, 0.142],
  ['POPCAT', popcat, 0.133],
  ['Duckling', duck, 0.103],
  ['BONK Dog', bonk, 0.15],
  ['Jupiter Cat', jupiter, 0.127],
]) {
  test(name + ' keeps the supporting foot planted as weight shifts', () => {
    const hero = make(new Group())
    const pos = new Vector3()
    for (let i = 0; i < 120; i++) {
      const phase = (i * Math.PI) / 60
      hero.animate(phase / 14.6, phase, 1, 0, Math.sin(phase))
      const stance = Math.cos(phase) > 0 ? 0 : 1
      const ankle = hero.feet[stance].foot.getWorldPosition(pos).y
      assert.ok(Math.abs(ankle - height) < 1e-6)
      const raised = hero.feet[1 - stance].foot.getWorldPosition(pos).y
      assert.ok(raised >= ankle - 1e-6)
      if (i % 60 === 0) assert.ok(raised > ankle + 0.24)
    }
  })
}

for (const [name, make] of [
  ...ducks,
  ...penguins,
  ['MagicBlock', magicblock],
  ['Orca', orca],
  ['Raydium', raydium],
  ['Eno · Ecosystem Call', ecosystemCall],
  ['Claynosaurz', claynosaurz],
  ['dogwifhat', dogwifhat],
  ['Kumeka Team', kumekaTeam],
  ['Superteam', superteam],
  ['Simon', simon],
  ['Okay Bears', okayBears],
  ['SMB', smb],
  ['Meteora', meteora],
  ['Helius', helius],
  ['Solana', solana],
  ['POPCAT', popcat],
  ['Phantom', phantom],
  ['Jupiter Cat', jupiter],
  ['BONK Dog', bonk],
  ['Duckling', duck],
])
  for (const { id: backpacks } of catalog.backpacks.filter((item) =>
    make === duck ? item.id === 'exchange' : item.id !== 'none',
  ))
    test(name + ' clears ' + backpacks + ' throughout the stride', () => {
      const hero = make(new Group(), { hats: 'none', backpacks })
      // Test in arm-local coordinates. Enclose cylindrical cuffs and rings in
      // bounding spheres and use the exact radius for scaled spherical parts.
      const segments = [],
        pack = []
      for (const { shoulder } of hero.arms)
        shoulder.traverse((node) => {
          if (node.shape) segments.push(node)
        })
      hero.harness.traverse((node) => {
        if (!node.shape) return
        node.shape.computeBoundingBox()
        const mesh = node.shape.index ? node.shape.toNonIndexed() : node.shape
        pack.push({ node, points: mesh.attributes.position })
      })
      // On a continuous skin the second joint carries the dominant weight.
      // Test actual skin vertices against each pack part in its local frame.
      const skinVertices = []
      const point = new Vector3()
      if (hero.skin) {
        const { skeleton, geometry } = hero.skin
        const checkedJoints = hero.arms.flatMap(({ shoulder, elbow }) =>
          (elbow ? [shoulder, elbow] : [shoulder]).map((joint) => skeleton.bones.indexOf(joint)),
        )
        // Include the head to catch the backward brim of Blaze's cap on the carry loop.
        if (backpacks === 'exchange') checkedJoints.push(1)
        const joints = geometry.attributes.skinIndex
        for (let i = 0; i < joints.count; i++) {
          if (checkedJoints.includes(joints.getY(i))) skinVertices.push(i)
        }
        assert.ok(skinVertices.length > 0)
      } else assert.ok(segments.length > 0)
      const bounds = new Box3(),
        triangle = new Triangle(),
        nearest = new Vector3(),
        sphere = new Sphere()
      const inverse = new Matrix4(),
        local = new Matrix4()
      for (let frame = 0; frame < 48; frame++) {
        const phase = (frame * Math.PI) / 24
        for (const [speed, jump] of [
          [0, 0],
          [0.5, 0],
          [1, 0],
          [1, 0.15],
          [1, 0.3],
        ]) {
          hero.animate(phase, phase, speed, jump, Math.cos(phase))
          hero.base.updateMatrixWorld()
          if (hero.skin) {
            bounds.makeEmpty()
            for (const part of pack) {
              part.inverse ??= new Matrix4()
              part.inverse.copy(part.node.matrixWorld).invert()
              bounds.union(part.node.shape.boundingBox.clone().applyMatrix4(part.node.matrixWorld))
            }
            for (const i of skinVertices) {
              hero.skin.getVertexPosition(i, point)
              if (!bounds.containsPoint(point)) continue
              for (const { node, inverse } of pack) {
                nearest.copy(point).applyMatrix4(inverse)
                assert.ok(!node.shape.boundingBox.containsPoint(nearest), 'Skin hit pack at frame ' + frame)
              }
            }
          }
          for (const segment of segments) {
            inverse.copy(segment.matrixWorld).invert()
            const shape = segment.shape
            if (shape.type === 'SphereGeometry') {
              sphere.center.set(0, 0, 0)
              sphere.radius = shape.parameters.radius
            } else {
              if (!shape.boundingSphere) shape.computeBoundingSphere()
              sphere.copy(shape.boundingSphere)
            }
            for (const { node, points } of pack) {
              local.multiplyMatrices(inverse, node.matrixWorld)
              if (!bounds.copy(node.shape.boundingBox).applyMatrix4(local).intersectsSphere(sphere)) continue
              for (let i = 0; i < points.count; i += 3) {
                triangle.setFromAttributeAndIndices(points, i, i + 1, i + 2)
                triangle.a.applyMatrix4(local)
                triangle.b.applyMatrix4(local)
                triangle.c.applyMatrix4(local)
                triangle.closestPointToPoint(sphere.center, nearest)
                assert.ok(!sphere.containsPoint(nearest), 'Arm hit ' + node.shape.type + ' at frame ' + frame)
              }
            }
          }
        }
      }
    })

test('Meteora launches one rising meteor per streak and resets between rows', () => {
  const hero = meteora(new Group())
  const { meteor } = hero
  hero.animate(0, 0, 0, 0, 0)
  meteor.updateWorldMatrix(true, false)
  assert.ok(meteor.matrixWorld.elements.every(Number.isFinite))
  assert.ok(meteor.scale.x < 0.01)
  for (const start of [1, 3]) {
    let launches = 0
    let lastHeight = 0
    for (let frame = 0; frame < 150; frame++) {
      const t = start + (frame * harvestDelay) / 10
      if (frame % 10 === 0) hero.collect(t)
      hero.animate(t, t * 14.6, 1, 0, Math.sin(t))
      if (meteor.scale.x < 0.01) {
        lastHeight = 0
        continue
      }
      if (!lastHeight) launches++
      assert.ok(meteor.position.y > lastHeight)
      lastHeight = meteor.position.y
    }
    assert.equal(launches, 1)
    assert.ok(meteor.scale.x < 0.01)
  }
})

test('PENGU balances one snowflake above the flipper per harvest streak', () => {
  const hero = makeHero('pengu')
  const wing = hero.arms[1].shoulder
  const tip = new Vector3()
  const flake = new Vector3()
  const pose = (t) => hero.animate(t, t * 14.6, 1, 0, Math.sin(t))
  for (const start of [0, 2]) {
    let rises = 0
    let visible = false
    for (let frame = 0; frame < 150; frame++) {
      const t = start + (frame * harvestDelay) / 10
      if (frame % 10 === 0) hero.collect(t)
      pose(t)
      const up = hero.snowflake.scale.x > 0.9
      if (up && !visible) rises++
      visible = up
      if (frame === 30) {
        assert.ok(up)
        wing.localToWorld(tip.set(0, -0.938, 0))
        hero.snowflake.getWorldPosition(flake)
        assert.ok(flake.y > tip.y + 0.28)
        assert.ok(Math.abs(flake.x - tip.x) < 0.35)
      }
    }
    assert.equal(rises, 1)
    assert.ok(hero.snowflake.scale.x < 0.01)
  }
})

test('SMB restores the visor and hibiscus independently and folds its arms at rest', () => {
  const hero = makeHero('banana-scout')
  assert.ok(hero.visor && hero.flower)
  for (const { id: hats } of catalog.hats) {
    for (const { id: glasses } of catalog.glasses) {
      const monkey = smb(new Group(), { hats, glasses, backpacks: 'crate' })
      assert.equal(!!monkey.visor, glasses === 'none')
      assert.equal(!!monkey.flower, hats === 'none')
    }
  }
  for (const t of [0, 2]) {
    hero.animate(t, 0, 0, 0, 0)
    const [left, right] = hero.arms.map(({ hand }) => hand.getWorldPosition(new Vector3()))
    assert.ok(left.x > 0.18 && right.x < -0.18)
    assert.ok(right.y > left.y + 0.15)
    assert.ok(Math.min(left.z, right.z) > 0.42)
    hero.collect(t)
  }
})

test('SMB tosses once per row and catches the banana before lowering the hand', () => {
  const scout = smb(new Group())
  const hand = scout.arms[1].hand
  const clearance = () =>
    scout.banana.getWorldPosition(new Vector3()).y - hand.getWorldPosition(new Vector3()).y
  const sample = (t) => scout.animate(t, t * 14.6, 1, 0, 0)
  let airborne = false
  let throws = 0
  let next = 0
  for (let frame = 0; frame <= 180; frame++) {
    const t = frame / 120
    if (t >= next) {
      scout.collect(next)
      next += harvestDelay
    }
    sample(t)
    const high = clearance() > 0.6
    if (high && !airborne) throws++
    airborne = high
    if (frame === 39) assert.ok(clearance() > 0.9)
    if (frame === 62) {
      assert.ok(clearance() < 0.4)
      assert.equal(scout.banana.scale.x, 1)
    }
  }
  assert.equal(throws, 1)
  assert.ok(scout.banana.scale.x < 0.01)
  scout.collect(2.2)
  sample(2.52)
  assert.ok(clearance() > 0.9)
})

test('Okay Bears wears its OKAY cap by default, replacing it only for a selected hat', () => {
  assert.ok(makeHero('honey-bear').cap)
  for (const { id: hats } of catalog.hats) {
    const bear = okayBears(new Group(), { hats, backpacks: 'crate', glasses: 'round' })
    assert.equal(Boolean(bear.cap), hats === 'none')
    const { hand, sign } = bear.arms[0]
    const paw = () => hand.getWorldPosition(new Vector3())
    bear.animate(0, 0, 0, 0, 0)
    const rest = paw()
    assert.ok(sign.scale.x < 0.01)
    bear.collect(1)
    bear.collect(1 + harvestDelay)
    bear.animate(1.3, 0, 0, 0, 0)
    assert.ok(sign.scale.x > 0.99)
    assert.ok(paw().y > rest.y + 0.9)
    assert.ok(paw().x < -0.91, 'The OK sign should clear the cheek')
    bear.animate(2, 0, 0, 0, 0)
    assert.ok(sign.scale.x < 0.01)
    assert.ok(paw().distanceTo(rest) < 0.06)
  }
})

test('Simon keeps both fists in the rotating wardrobe preview throughout the flex', () => {
  const host = simon(new Group())
  const p = new Vector3()
  host.collect(0)
  for (let frame = 0; frame <= 70; frame++) {
    host.animate(frame / 100, 0, 0, 0, 0)
    for (const { hand } of host.arms) {
      hand.getWorldPosition(p)
      assert.ok(Math.hypot(p.x, p.z) + 0.22 < 3.77 / 2)
    }
  }
})

test('Simon makes one continuous flex while running through a row of carrots', () => {
  const host = simon(new Group())
  const pose = (t) => host.animate(t, 14.6 * t, 1, 0, 0)
  const hands = () => host.arms.map(({ hand }) => hand.getWorldPosition(new Vector3()))
  pose(0)
  const rest = host.arms[0].biceps.scale.x
  let previous = rest
  let lowering = false
  for (let frame = 0; frame <= 64; frame++) {
    const t = (frame * harvestDelay) / 4
    pose(t)
    if (frame % 4 === 0) {
      const before = hands()
      host.collect(t)
      pose(t)
      hands().forEach((p, i) => assert.ok(p.distanceTo(before[i]) < 1e-6, 'Pickup snapped a fist'))
    }
    const width = host.arms[0].biceps.scale.x
    if (lowering) assert.ok(width <= previous, 'Flex restarted during the same row')
    if (width < previous) lowering = true
    previous = width
  }
  assert.ok(lowering)
  assert.equal(previous, rest)
  host.collect(3)
  pose(3.21)
  assert.ok(host.arms[0].biceps.scale.x > rest)
})

test('Simon flexes both arms and relaxes after repeated pickups with every hat', () => {
  for (const { id: hats } of catalog.hats) {
    const host = simon(new Group(), { hats, backpacks: 'crate', glasses: 'round' })
    const pose = (t) => host.animate(t, 0, 0, 0, 0)
    const height = (node) => node.getWorldPosition(new Vector3()).y
    pose(0)
    const width = host.arms[0].biceps.scale.x
    for (const t of [1, 1.32]) {
      host.collect(t)
      pose(t + 0.21)
      for (const { hand, elbow, shoulder, biceps } of host.arms) {
        assert.ok(height(hand) > height(elbow) + 0.45)
        assert.ok(height(elbow) > height(shoulder))
        assert.ok(biceps.scale.x > width * 1.15)
      }
    }
    pose(2.1)
    for (const { hand, elbow, biceps } of host.arms) {
      assert.ok(height(hand) < height(elbow))
      assert.equal(biceps.scale.x, width)
    }
  }
})

test('Superteam winks and punches the air on pickup, including with a hat equipped', () => {
  for (const { id: hats } of catalog.hats) {
    const bee = superteam(new Group(), { hats, backpacks: 'crate', glasses: 'round' })
    assert.equal(bee.feelers.length, hats === 'none' ? 2 : 0)
    const pose = (t) => {
      bee.animate(t, 0, 0, 0, 0)
      return bee.arms[0].hand.getWorldPosition(new Vector3()).y
    }
    assert.ok(pose(0) < 0.8)
    for (const t of [1, 1.34]) {
      bee.collect(t)
      assert.ok(pose(t + 0.21) > 1.75)
      assert.ok(bee.eyes[1].scale.y < 0.12)
      assert.ok(bee.eyes[0].scale.y > 0.9)
    }
    assert.ok(pose(2) < 0.8)
    assert.ok(bee.eyes[1].scale.y > 0.9)
  }
})

test('Kumeka Team raises both hands to its cheeks and grins on each pickup', () => {
  for (const { id: hats } of catalog.hats) {
    const hero = kumekaTeam(new Group(), { hats, backpacks: 'crate', glasses: 'round' })
    const pose = (t) => hero.animate(t, 0, 0, 0, 0)
    const heights = () => hero.arms.map(({ hand }) => hand.getWorldPosition(new Vector3()).y)
    pose(0)
    assert.ok(heights().every((y) => y < 0.7))
    for (const t of [1, 1.35]) {
      hero.collect(t)
      pose(t + 0.21)
      assert.ok(hero.grin.scale.y > 0.95)
      assert.ok(heights().every((y) => y > 1.64))
    }
    pose(2)
    assert.ok(hero.grin.scale.y < 0.01)
    assert.ok(heights().every((y) => y < 0.7))
  }
})

test('dogwifhat perks up on every pickup and swaps its knitted hat for equipped hats', () => {
  for (const { id: hats } of catalog.hats) {
    const dog = dogwifhat(new Group(), { hats, backpacks: 'crate' })
    const pose = (t) => dog.animate(t, 0, 0, 0, 0)
    pose(0)
    assert.equal(Boolean(dog.beanie), hats === 'none')
    const idle = dog.beanie?.position.y
    for (const t of [1, 1.28]) {
      dog.collect(t)
      pose(t + 0.16)
      assert.ok(dog.tongue.scale.y > 0.9)
      if (dog.beanie) assert.ok(dog.beanie.position.y > idle + 0.08)
    }
    pose(2)
    assert.ok(dog.tongue.scale.y < 0.01)
    if (dog.beanie) assert.equal(dog.beanie.position.y, idle)
  }
})

test('Claynosaurz opens its jaw and fans out the frill on repeated pickups', () => {
  for (const hats of ['none', 'straw']) {
    const dino = claynosaurz(new Group(), { hats, backpacks: 'crate' })
    const pose = (t) => dino.animate(t, 0, 0, 0, 0)
    pose(0)
    const rest = dino.jaw.position.y
    for (const t of [1, 1.29]) {
      dino.collect(t)
      pose(t + 0.18)
      assert.ok(dino.jaw.position.y < rest - 0.07)
      assert.ok(dino.frill.scale.x > 1.1)
    }
    pose(2)
    assert.equal(dino.jaw.position.y, rest)
    assert.equal(dino.frill.scale.x, 1)
  }
})

test('Eno keeps both hands and the mic moving smoothly through a row of carrots', () => {
  const host = ecosystemCall(new Group())
  const running = ecosystemCall(new Group())
  const pose = (actor, t) => {
    actor.animate(t, 14.6 * t, 1, 0, 0)
    return [actor.mic, ...actor.arms.map(({ hand }) => hand)].map((node) =>
      node.getWorldPosition(new Vector3()),
    )
  }
  for (let i = 0; i < 16; i++) {
    const t = i * harvestDelay
    const before = pose(host, t)
    host.collect(t)
    const after = pose(host, t)
    after.forEach((point, j) => assert.ok(point.distanceTo(before[j]) < 1e-6, 'Pickup snapped the pose'))
    if (i === 2) assert.ok(after[0].distanceTo(host.mouth.getWorldPosition(new Vector3())) < 0.46)
    if (i >= 10) assert.deepEqual(after, pose(running, t))
  }
  host.collect(3)
  const [mic] = pose(host, 3.25)
  assert.ok(mic.distanceTo(host.mouth.getWorldPosition(new Vector3())) < 0.46)
})

test('Eno raises the mic, speaks and waves, then returns to rest with each hat', () => {
  for (const { id: hats } of catalog.hats) {
    const host = ecosystemCall(new Group(), { hats, backpacks: 'orbit' })
    const pose = (t) => host.animate(t, 0, 0, 0, 0)
    const position = (node) => node.getWorldPosition(new Vector3())
    pose(0)
    const idle = position(host.mic).y
    assert.ok(host.frames)
    for (const time of [1, 1.29]) {
      host.collect(time)
      pose(time + 0.2)
      const mic = position(host.mic)
      assert.ok(mic.y > idle + 0.32)
      assert.ok(mic.distanceTo(position(host.mouth)) < 0.46)
      assert.ok(mic.z > position(host.frames).z + 0.12)
      assert.ok(host.mouth.scale.y > 1)
      assert.ok(position(host.arms[1].hand).y > 1.36)
    }
    pose(2)
    assert.ok(host.mouth.scale.y < 1)
    assert.ok(Math.abs(position(host.mic).y - idle) < 0.06)
  }
  for (const { id: glasses } of catalog.glasses) {
    const host = ecosystemCall(new Group(), { glasses })
    assert.equal(Boolean(host.frames), glasses === 'none')
  }
})

test('Raydium spreads its fins and sends six hexagons past the face on consecutive pickups', () => {
  const ray = raydium(new Group())
  const pose = (t) => ray.animate(t, 0, 0, 0, 0)
  const hidden = () => ray.sparks.every((spark) => spark.scale.x < 0.01)
  pose(0)
  assert.ok(hidden())
  assert.equal(ray.sparks.length, 6)
  for (const time of [1, 1.4]) {
    ray.collect(time)
    pose(time)
    assert.ok(hidden())
    pose(time + 0.3)
    assert.ok(ray.sparks.every((spark) => spark.scale.x > 0.8 && Math.abs(spark.position.x) > 0.81))
    assert.ok(ray.arms.every(({ shoulder }) => Math.abs(Math.cos(shoulder.rotation.z)) < 0.1))
  }
  pose(2.2)
  assert.ok(hidden())
  assert.ok(ray.arms.every(({ shoulder }) => Math.cos(shoulder.rotation.z) < -0.4))
})

test('Orca splashes on each pickup and then settles back into a swim', () => {
  const whale = orca(new Group())
  const pose = (t) => whale.animate(t, 14.6 * t, 1, 0, 0)
  const hidden = () => whale.droplets.every(({ drop }) => drop.scale.y < 0.01)
  pose(0)
  assert.ok(hidden())
  for (const time of [1, 1.35]) {
    whale.collect(time)
    pose(time)
    assert.ok(hidden())
    pose(time + 0.3)
    assert.equal(whale.droplets.length, 8)
    assert.ok(
      whale.droplets.every(
        ({ drop, s }) => drop.scale.y > 0.8 && drop.position.x * s > 0.8 && drop.position.y > 1.6,
      ),
    )
    assert.ok(whale.arms.every(({ shoulder }) => Math.abs(shoulder.rotation.z) > Math.PI / 2))
  }
  pose(2.1)
  assert.ok(hidden())
})

for (const [name, make] of [
  ['Orca', orca],
  ['Raydium', raydium],
]) {
  test(name + ' keeps its tail above the ground and below the backpack during turns', () => {
    const hero = make(new Group(), { backpacks: 'exchange' })
    const pt = new Vector3()
    const bounds = new Box3()
    hero.harness.traverse((node) => {
      if (!node.shape) return
      node.shape.computeBoundingBox()
      node.updateMatrix()
      bounds.union(node.shape.boundingBox.clone().applyMatrix4(node.matrix))
    })
    const inverse = new Matrix4()
    for (let i = 0; i < 120; i++) {
      const t = i / 15
      if (i % 13 === 0) hero.collect(t)
      hero.animate(t, t * 14.6, (i % 3) / 2, 0, Math.sin(t * 5))
      hero.base.updateMatrixWorld()
      inverse.copy(hero.harness.matrixWorld).invert()
      hero.tail.traverse((node) => {
        if (!node.shape) return
        const vertices = node.shape.attributes.position
        for (let j = 0; j < vertices.count; j++) {
          pt.fromBufferAttribute(vertices, j).applyMatrix4(node.matrixWorld)
          assert.ok(pt.y > 0.04)
          assert.ok(!bounds.containsPoint(pt.applyMatrix4(inverse)))
        }
      })
    }
  })
}

test('MagicBlock lets the first burst rise through a rapid row of carrots', () => {
  const wizard = magicblock(new Group())
  for (let i = 0; i < 3; i++) wizard.collect(i * harvestDelay)
  wizard.animate(0.3, 0, 0, 0, 0)
  assert.ok(wizard.blocks.every(({ cube }) => cube.position.y > 1.6 && cube.scale.x > 0.7))
})

test('MagicBlock casts six blocks on pickup and resets them for the next harvest', () => {
  const wizard = magicblock(new Group())
  const pose = (t) => wizard.animate(t, 0, 0, 0, 0)
  const hidden = () => wizard.blocks.every(({ cube }) => cube.scale.x < 0.01)
  pose(0)
  assert.equal(wizard.blocks.length, 6)
  assert.ok(hidden())
  wizard.collect(1)
  pose(1.25)
  assert.ok(
    wizard.blocks.every(
      ({ cube, s }) => cube.scale.x > 0.7 && cube.position.x * s > 0.8 && cube.position.y > 1.6,
    ),
  )
  wizard.collect(1.26)
  pose(1.27)
  assert.ok(hidden())
  pose(1.55)
  assert.ok(!hidden())
  pose(2)
  assert.ok(hidden())
})

test('Helius flares on pickup and hides the sparks again with and without a hat', () => {
  for (const hats of ['none', 'straw']) {
    const lion = helius(new Group(), { hats, backpacks: 'crate' })
    lion.animate(1, 0, 0, 0, 0)
    const ray = lion.rays[0]
    const resting = ray.tuft.scale.y
    assert.ok(lion.rays.every(({ spark }) => spark.scale.x < 0.01))
    lion.collect(1)
    lion.animate(1.16, 0, 0, 0, 0)
    assert.ok(ray.tuft.scale.y > resting + 0.3)
    assert.ok(ray.spark.scale.x > 0.6)
    lion.animate(1.6, 0, 0, 0, 0)
    assert.ok(lion.rays.every(({ spark }) => spark.scale.x < 0.01))
    assert.ok(Math.abs(ray.tuft.scale.y - resting) < 0.05)
  }
})

test('Solana lights each stripe in order on pickup, then returns to rest', () => {
  const fox = solana(new Group())
  fox.collect(1)
  for (const [i, stripe] of fox.stripes.entries()) {
    fox.animate(1.11 + 0.092 * i, 0, 0, 0, 0)
    assert.ok(stripe.scale.x > 1.3)
    assert.ok(stripe.flash.scale.x > 0.9)
    assert.ok(fox.stripes.every((other) => other === stripe || other.scale.x < 1.1))
  }
  fox.animate(1.5, 0, 0, 0, 0)
  assert.ok(fox.stripes.every((stripe) => stripe.scale.x === 1))
})

test('Solana perks both ears without snapping back on consecutive pickups with any hat', () => {
  for (const { id: hats } of catalog.hats) {
    const fox = solana(new Group(), { hats, backpacks: 'crate' })
    const pose = (t) => {
      fox.animate(t, 0, 0, 0, 0)
      return fox.ears.map((ear) => Math.abs(ear.rotation.z))
    }
    const rest = pose(0)
    fox.collect(0)
    for (let i = 1; i <= 3; i++) {
      const t = i * harvestDelay
      const lifted = pose(t)
      assert.ok(lifted.every((angle, j) => angle < rest[j]))
      fox.collect(t)
      assert.deepEqual(pose(t), lifted)
    }
    assert.ok(pose(0.55).every((angle, j) => Math.abs(angle - rest[j]) < 0.05))
  }
})

test('Phantom floats above the ground and leaves sparks behind as it moves', () => {
  const tree = new Group()
  const ghost = phantom(tree)
  const height = (t) => {
    ghost.animate(t, 0, 0, 0, 0)
    return ghost.rack.getWorldPosition(new Vector3()).y
  }
  assert.ok(height(0.44) > height(1.33) + 0.15)
  ghost.base.position.x = 1
  ghost.animate(1.39, 1, 1, 0, 0)
  const trail = tree.children.filter((node) => node !== ghost.base)
  assert.ok(trail.some((star) => star.position.x < 0.5))
  ghost.animate(2, 2, 1, 0, 0)
  assert.ok(trail.every((star) => star.position.x > 0.5))
})

test('POPCAT opens on pickup, repeats for successive crops and closes at rest', () => {
  const cat = popcat(new Group())
  const mouth = (t) => {
    cat.animate(t, 0, 0, 0, 0)
    return cat.jaw.scale.y
  }
  const rest = mouth(0)
  cat.collect(1)
  assert.ok(mouth(1.08) > 10 * rest)
  cat.collect(1.11)
  assert.ok(mouth(1.12) < 3 * rest)
  assert.ok(mouth(1.2) > 10 * rest)
  assert.equal(mouth(1.5), rest)
})

test('Backpack Exchange rides at shoulder height on every Danger Valley duck', () => {
  for (const [name, make] of ducks) {
    const hero = make(new Group(), { hats: 'none', backpacks: 'exchange' })
    const { harness, arms, feet } = hero
    const shell = harness.children.find((part) => part.finish === 'denim')
    shell.shape.computeBoundingBox()
    hero.base.updateMatrixWorld()
    const bounds = shell.shape.boundingBox.clone().applyMatrix4(shell.matrix).applyMatrix4(harness.matrix)
    const shoulder = arms[0].shoulder.position.y
    assert.ok(bounds.min.y > feet[0].hip.position.y, name + ' hangs below the hips')
    assert.ok(Math.abs(bounds.getCenter(new Vector3()).y - shoulder) < 0.13, name + ' misses the shoulders')
  }
})

for (const fps of [20, 30, 60, 120]) {
  test('the load bends, overshoots, and settles at ' + fps + ' fps', () => {
    const advance = carrotStack(10)
    const rack = { x: 2, y: 1.6, z: -1 }
    let velocity = 0,
      phase = 0,
      peak = 0,
      rebound = 0
    const dt = 1 / fps
    for (let i = 0; i < fps * 3; i++) {
      const t = i * dt
      const dir = t < 0.75 ? 1 : t < 1.5 ? -1 : 0
      velocity += (dir - velocity) * (1 - Math.exp(-dt * 17))
      const face = Math.PI / 2 - Math.min(Math.PI, Math.max(0, t - 0.75) * 14)
      phase += Math.abs(velocity) * 14.6 * dt
      const links = advance(dt, rack, velocity, 0, phase, Math.abs(velocity), face, t)
      assert.deepEqual(links[0].position, rack)
      for (let j = 1; j < links.length; j++) {
        const a = links[j - 1].position,
          b = links[j].position
        assert.ok(Math.abs(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) - 0.63) < 1e-6)
        assert.ok(b.y > a.y + 0.48)
      }
      if (t > 0.75 && t < 1.2) peak = Math.max(peak, links[3].position.x - rack.x)
      if (t > 1.5) rebound = Math.min(rebound, links[9].position.x - rack.x)
      if (t > 2.7) assert.ok(Math.abs(links[9].position.x - rack.x) < 0.01)
    }
    assert.ok(peak > 0.4 && peak < 0.75)
    assert.ok(rebound < -0.5)
  })
}

test('Jupiter sweeps both ways and changes tail curvature without stretching', () => {
  const cat = jupiter(new Group())
  let tail
  cat.base.traverse((node) => {
    if (node.finish === 'fur') tail = node.shape
  })
  const { radialSegments, heightSegments } = tail.parameters
  const { position } = tail.attributes
  const tips = new Box3(),
    bends = []
  let length
  for (let frame = 0; frame < 240; frame++) {
    const t = frame / 30,
      running = frame < 120 ? 0 : 1
    cat.animate(t, 14.6 * t, running, 0, running * Math.sin(5 * t))
    const centers = []
    let total = 0
    for (let i = 0; i <= heightSegments; i++) {
      const index = i * (radialSegments + 1)
      const center = new Vector3()
        .fromBufferAttribute(position, index)
        .lerp(new Vector3().fromBufferAttribute(position, index + radialSegments / 2), 0.5)
      if (i) total += center.distanceTo(centers[i - 1])
      centers.push(center)
    }
    length ??= total
    assert.ok(length > 1 && Math.abs(length - total) < 1e-5)
    assert.ok(centers[0].length() < 1e-5)
    if (!running) {
      tips.expandByPoint(centers.at(-1))
      bends.push(centers[0].distanceTo(centers.at(-1)))
    }
  }
  assert.ok(tips.min.x < -0.8 && tips.max.x > 0.8)
  assert.ok(Math.max(...bends) - Math.min(...bends) > 0.12)
})

test('All four Danger Valley Ducks wag their tail feathers independently of the torso', () => {
  for (const id of Object.keys(valley)) {
    const hero = valleyDuck(new Group(), id, { backpacks: 'none' })
    const { skin } = hero
    const { position, skinWeight } = skin.geometry.attributes
    let tip = -1
    for (let i = 0; i < position.count; i++) {
      if (skinWeight.getZ(i) > 0.9 && (tip < 0 || position.getY(i) > position.getY(tip))) tip = i
    }
    assert.ok(tip >= 0, id)
    const sample = (t) => {
      hero.animate(t, 0, 0, 0, 0)
      hero.base.updateMatrixWorld()
      return hero.harness.parent.worldToLocal(skin.getVertexPosition(tip, new Vector3()))
    }
    assert.ok(sample(0.52).distanceTo(sample(0.73)) > 0.04, id)
  }
})

test('BONK wags at rest and on the move, keeping the curl clear of each pack', () => {
  for (const { id: backpacks } of catalog.backpacks) {
    const dog = bonk(new Group(), { backpacks })
    let tail
    dog.base.traverse((node) => {
      if (node.finish === 'bonkTail') tail = node
    })
    const vertices = tail.shape.attributes.position
    const pack = []
    dog.harness.traverse((node) => {
      if (!node.shape) return
      node.shape.computeBoundingBox()
      pack.push({ node, box: new Box3() })
    })
    const local = new Matrix4(),
      inverse = new Matrix4(),
      point = new Vector3()
    for (const motion of [0, 1]) {
      const tips = new Box3()
      for (let frame = 0; frame < 90; frame++) {
        const t = frame / 30 + motion * 3
        dog.animate(
          t,
          14.6 * t,
          motion,
          0.3 * motion * Math.max(0, Math.sin(7 * t)),
          motion * Math.sin(5 * t),
        )
        dog.base.updateMatrixWorld()
        inverse.copy(tail.matrixWorld).invert()
        for (const { node, box } of pack) {
          local.multiplyMatrices(inverse, node.matrixWorld)
          box.copy(node.shape.boundingBox).applyMatrix4(local)
        }
        for (let i = 0; i < vertices.count; i++) {
          point.fromBufferAttribute(vertices, i)
          for (const { box } of pack) {
            assert.ok(!box.containsPoint(point), backpacks)
          }
        }
        // The last ring is the cream tip. Keep it outside BONK's rounded back.
        point.add(tail.position)
        assert.ok(Math.hypot(point.x, point.z / 0.91) > 0.5)
        tips.expandByPoint(point)
      }
      assert.ok(tips.max.x - tips.min.x > 0.45, backpacks)
    }
  }
})
