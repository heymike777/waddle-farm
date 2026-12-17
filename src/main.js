import { feeder, eggsDue, eggOrder } from './coop.js'
import { landscape, colors } from './chapter-art.js'
import { production } from './production.js'
import { modes } from './modes.js'
import { connectFarm } from './account.js'
import {
  capacityFor,
  levelFor,
  harvestRadius,
  saleRadius,
  harvestDelay,
  throwDelay,
  regrow,
  speedLimit,
} from './rules.js'
import { sparkles, trails } from './sparkle.js'
import { copy } from './en.js'
import * as T from 'three'
import { group, ball, cyl, ring, bake, PI } from './toys.js'
import { softLight } from './light.js'
import { farm, bed, counter, sale, shore } from './farm.js'
import { characters } from './characters.js'
import { carrotStack } from './cargo.js'
import { bunny, carrot, potato, customers } from './animals.js'
import { market, customerSpot as rabbit, largestOrder, price, potatoPrice } from './market.js'

const $ = (id) => document.getElementById(id)
const account = await connectFarm()
if (!account) throw new Error('Farm unavailable')
const saved = account.state
const hills = saved?.active === 1
const stage = saved?.active ?? 0
let work,
  displayStock = []
const producing = () => work && !gameModes.active
const paused = () => roster.paused || $('account').open || gameModes.paused || work?.paused
const canvas = $('game'),
  scene = new T.Scene()
canvas.setAttribute('aria-label', copy.controls)
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const sun = new T.DirectionalLight(0xfff3e5, 2.74)
sun.position.set(-7.37, 11, 3.78)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.5, far: 36 })
sun.shadow.bias = -0.0002
sun.shadow.normalBias = 0.018
sun.shadow.radius = 4.5
scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffceac, 1.52))
const rim = new T.DirectionalLight(0xfff3cf, 1.28)
rim.position.set(1, 3, -6)
scene.add(rim)
const camera = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 95)
const render = softLight(renderer, camera)
let width, height, viewW, viewH, pitch, foreshorten, portrait
function resize() {
  width = innerWidth
  height = innerHeight
  const aspect = width / height
  portrait = T.MathUtils.smoothstep(1 / aspect, 0.64, 1.71)
  pitch = 0.56 + 0.17 * portrait
  foreshorten = Math.sin(pitch)
  camera.rotation.x = -pitch
  viewH = Math.max(7.1 / aspect, 10.36 + 3.06 * portrait)
  viewW = viewH * aspect
  renderer.setPixelRatio(Math.min(2, devicePixelRatio, Math.sqrt(3300000 / (width * height))))
  renderer.setSize(width, height, false)
  Object.assign(camera, { left: -viewW / 2, right: viewW / 2, top: viewH / 2, bottom: -viewH / 2 })
  camera.updateProjectionMatrix()
}
resize()
const world = new T.Group(),
  actors = new T.Group()
const { time, plots, sails } = farm(
  scene,
  world,
  hills,
  actors,
  stage,
  stage >= 2 ? colors[stage] : undefined,
)
const chapter = stage >= 2 ? landscape(actors, stage, plots) : null
const roster = characters(scene, renderer, stopMovement, account)
window.addEventListener('resize', () => {
  resize()
  if (paused()) {
    updateCamera(0)
    render(scene)
  }
})
const player = new T.Vector3(saved?.position.x ?? 0, 0, saved?.position.z ?? 0.81)
let line = market(customers.length, saved?.sales, saved?.received, hills)
const rabbits = line.customers.map(({ id }) => bunny(actors, id, hills, stage === 2))
const focus = new T.Vector3(0.22, 0, -1.49)
const orderUI = $('order')
function updateCamera(dt) {
  const k = 1 - Math.exp(-dt * 5.2)
  const inset = Math.max(1.3, viewW * 0.5 - 0.95)
  const follow = T.MathUtils.clamp(
    player.x * 0.5 + 0.4 * portrait + 0.62 * squash((player.z - 1) / 3),
    player.x - inset,
    player.x + inset,
  )
  focus.x += (follow - focus.x) * k
  focus.z +=
    ((player.z - 0.81) * 0.63 - 0.42 - 0.83 * portrait - Math.max(0, inventory - 5) * 0.81 - focus.z) * k
  camera.position.set(focus.x, Math.sin(pitch) * 25, focus.z + Math.cos(pitch) * 25)
  camera.updateMatrixWorld()
  if (stage === 2 && producing()) {
    const nearby = distance(feeder) < 1.65
    const feed = new T.Vector3(feeder.x + (nearby ? 1.92 : 0), 0.71, feeder.z).project(camera)
    const label = $('trough-label')
    label.style.left = Math.max(label.offsetWidth / 2 + 6, ((1 + feed.x) * width) / 2) + 'px'
    label.style.top = ((1 - feed.y) * height) / 2 + 'px'
  }
  const buyer = rabbits[line.bubble(clock).id].base.position
  const close = 1 - squash((distance(rabbit) - 1.75) / 1.1)
  const bubble = new T.Vector3(buyer.x - 0.129 + close * 0.63, 2.51 + 0.23 * close, buyer.z - 0.394).project(
    camera,
  )
  const x = ((1 + bubble.x) * width) / 2
  const maxX = width - orderUI.offsetWidth / 2 - 9
  orderUI.style.left = Math.min(x, maxX) + 'px'
  orderUI.style.top =
    T.MathUtils.clamp(((1 - bubble.y) * height) / 2, orderUI.offsetHeight + 12, height - 36) + 'px'
  orderUI.classList.toggle('edge', x > width)
}
// Dynamic instances keep their geometry when switching crop or entering practice.
const produce = []
function crop(plot) {
  if (!hills || plot % 4 >= 2) return carrot(actors)
  const root = group(actors)
  produce.push({ veg: carrot(root), spud: potato(root), plot })
  return root
}
function showCrop() {
  for (const { veg, spud, plot } of produce) {
    const show = plot === undefined ? line.potatoes : line.hills
    veg.scale.setScalar(show ? 0.001 : 1)
    spud.scale.setScalar(show ? 1 : 0.001)
  }
}
for (const [i, p] of plots.entries()) {
  p.model = crop(i)
  p.model.position.set(p.x, 0.554, p.z)
  p.model.rotation.set(0.16 * Math.sin(i), i * 0.54, 0.21 * Math.cos(i))
  p.ready = saved && !chapter ? (saved.ready[i] - account.now) / 1000 : 0
}
function hide(o) {
  o.position.y = -60
}
const load = Array.from({ length: 10 }, () => crop())
let updateStack = carrotStack(load.length)
const delivery = Array.from({ length: 6 }, () => {
  const model = crop()
  hide(model)
  return { model, age: 1, from: new T.Vector3(), rotation: new T.Euler() }
})
showCrop()
const coinFx = Array.from({ length: largestOrder * (hills ? potatoPrice : price) }, () => {
  const model = group(actors)
  cyl(model, 0xffaf00, 0, 0, 0, 0.171, 0.071)
  ring(model, 0xffe151, 0, 0.04, 0, 0.137, 0.018)
  hide(model)
  return { model, age: 1 }
})
const dust = Array.from({ length: 64 }, (_, i) => {
  const o = group(actors)
  if (i >= 40) {
    ball(o, 0xfff0cc, 0, 0, 0, 0.19)
    ball(o, 0xffe6ba, 0.072, 0.062, 0.032, 0.144)
  }
  hide(o)
  return { o, age: 1, v: new T.Vector3() }
})
const showSparks = sparkles(scene, 40),
  stars = dust.slice(0, 40),
  arc = trails(scene, load.length)
let glint = 0,
  puff = 0
function particles(x, y, z, n, smoke = false) {
  for (let i = 0; i < n; i++) {
    const f = dust[smoke ? 40 + (puff++ % 24) : glint++ % 40]
    f.age = 0
    f.o.position.set(x, y, z)
    f.v
      .set(Math.random() - 0.5, Math.random() * 0.93 + 0.27, Math.random() - 0.5)
      .multiplyScalar(smoke ? 0.92 : 2.08)
  }
}
bake(world, scene)
const sync = bake(actors, scene, true)
let audio
function unlock() {
  if (!window.AudioContext) return
  if (!audio) audio = new AudioContext()
  if (audio.state === 'suspended') audio.resume().catch(() => {})
}
function note(freq, delay = 0, duration = 0.16) {
  if (!audio || audio.state !== 'running') return
  const start = audio.currentTime + delay,
    osc = audio.createOscillator(),
    gain = audio.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq * 0.95, start)
  osc.frequency.exponentialRampToValueAtTime(freq, start + 0.043)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(0.075, start + 0.013)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(gain)
  gain.connect(audio.destination)
  osc.start(start)
  osc.stop(start + duration)
}
// A tap chooses a world position. Dragging anywhere becomes a floating thumbstick.
const stick = $('stick'),
  knob = $('knob'),
  keys = new Set(),
  axis = new T.Vector2()
let press = null,
  target = null
function inputEnd() {
  press = null
  axis.set(0, 0)
  stick.removeAttribute('style')
  knob.removeAttribute('style')
}
canvas.onpointerdown = (e) => {
  if (paused() || press || e.button !== 0) return
  work?.cancel()
  unlock()
  const rect = stick.getBoundingClientRect(),
    r = rect.width / 2
  const x = rect.x + r,
    y = rect.y + r
  const onPad = Math.hypot(x - e.clientX, y - e.clientY) < r
  press = { id: e.pointerId, x: onPad ? x : e.clientX, y: onPad ? y : e.clientY, pad: onPad, r }
  target = null
  canvas.setPointerCapture(e.pointerId)
  if (onPad) moveStick(e)
}
function moveStick(e) {
  if (press?.id !== e.pointerId) return
  const dx = e.clientX - press.x,
    dy = e.clientY - press.y
  if (!press.pad && Math.hypot(dx, dy) < 7) return
  press.pad = true
  stick.style.left = press.x - press.r + 'px'
  stick.style.top = press.y - press.r + 'px'
  const range = press.r * 0.66
  axis.set(dx / range, dy / range).clampLength(0, 1)
  knob.style.transform = 'translate(' + axis.x * range + 'px,' + axis.y * range + 'px)'
}
canvas.onpointermove = moveStick
canvas.onpointerup = (e) => {
  if (press?.id !== e.pointerId) return
  if (!press.pad) {
    let x = focus.x + (e.clientX / width - 0.5) * viewW,
      z = focus.z + ((e.clientY / height - 0.5) * viewH) / foreshorten
    const order = orderUI.getBoundingClientRect()
    const hitOrder =
      Math.abs(e.clientX - order.x - order.width / 2) < order.width / 2 + 6 &&
      Math.abs(e.clientY - order.y - order.height / 2) < order.height / 2 + 8
    const atMarket =
      hitOrder ||
      Math.hypot(x - counter.x, z - counter.z + 1.62) < 2.06 ||
      rabbits.some(({ base }) => Math.hypot(x - base.position.x, z - base.position.z + 1.47) < 1.29) ||
      Math.hypot(x - sale.x, z - sale.z) < 1.12
    if (producing() && stage === 2) {
      const r = $('trough-label').getBoundingClientRect()
      if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
        x = feeder.x
        z = feeder.z
      }
    }
    if (producing() && work.tap(x, z, atMarket)) {
      inputEnd()
      return
    }
    if (atMarket) {
      x = sale.x
      z = sale.z
    } else if (!producing() && Math.hypot(x - bed.x, z - bed.z + 1) < 3.28) {
      const closest = plots
        .filter((p, i) => p.ready <= clock && line.canPick(i, inventory))
        .sort((a, b) => Math.hypot(a.x - x, a.z - z - 1) - Math.hypot(b.x - x, b.z - z - 1))[0]
      if (closest) {
        x = closest.x
        z = closest.z
      }
    }
    target = new T.Vector2(x, z)
  }
  inputEnd()
}
canvas.onlostpointercapture = canvas.onpointercancel = inputEnd
const keyMap = {
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
}
window.onkeydown = (e) => {
  if (paused() || !keyMap[e.code]) return
  e.preventDefault()
  work?.cancel()
  target = null
  keys.add(e.code)
  if (!e.repeat) unlock()
}
window.onkeyup = (e) => keys.delete(e.code)
function stopMovement() {
  work?.cancel()
  keys.clear()
  target = null
  inputEnd()
}
window.onblur = stopMovement
canvas.oncontextmenu = (e) => e.preventDefault()
let clock = 0,
  phase = 0,
  speed = 0,
  face = 0.56,
  turn = 0
let inventory = chapter ? 0 : (saved?.inventory ?? 2),
  capacity = capacityFor(line.sales),
  payout = 0,
  level = levelFor(line.sales),
  shownOrder = -1,
  nextSale = saved && !chapter ? (saved.throwAt - account.now) / 1000 : 0,
  nextHarvest = saved && !chapter ? (saved.pickAt - account.now) / 1000 : 0,
  toastEnd = 0
let flights = new Map()
const velocity = new T.Vector2(),
  direction = new T.Vector2(),
  travel = new T.Vector2()
const squash = (v) => Math.min(1, Math.max(0, v))
function pop(element) {
  element.classList.remove('pop')
  void element.offsetWidth
  element.classList.add('pop')
}
function toast(msg) {
  if (gameModes.paused) return
  $('toast').textContent = msg
  $('toast').className = 'visible'
  toastEnd = clock + 1.65
}
function distance(obj) {
  return Math.hypot(player.x - obj.x, player.z - obj.z)
}
function localXZ(obj) {
  const x = player.x - obj.x,
    z = player.z - obj.z
  const c = Math.cos(obj.angle),
    s = Math.sin(obj.angle)
  return [x * c - z * s, x * s + z * c]
}
function walk(dt) {
  const hero = roster.current
  direction.copy(axis)
  if (target) direction.set(target.x - player.x, target.y - player.z).multiplyScalar(5)
  for (const key of keys) {
    const [x, y] = keyMap[key]
    direction.x += x
    direction.y += y
  }
  direction.clampLength(0, 1)
  velocity.lerp(direction, 1 - Math.exp(-dt * 17))
  const oldX = player.x,
    oldZ = player.z
  player.x += dt * speedLimit * velocity.x
  player.z += dt * speedLimit * velocity.y
  const [sx, sz] = localXZ(counter)
  if (Math.abs(sx) < 1.88 && Math.abs(sz) < 1.04) {
    const dx = Math.sign(sx) * (1.88 - Math.abs(sx)),
      dz = Math.sign(sz) * (1.04 - Math.abs(sz))
    let offX = 0,
      offZ = 0
    if (Math.abs(dx) < Math.abs(dz)) offX = dx
    else offZ = dz
    const a = counter.angle
    player.x += offX * Math.cos(a) + offZ * Math.sin(a)
    player.z += offZ * Math.cos(a) - offX * Math.sin(a)
  }
  const d = distance(rabbit)
  if (d < 1.01 && d > 0.001) {
    player.x = rabbit.x + ((player.x - rabbit.x) * 1.01) / d
    player.z = rabbit.z + ((player.z - rabbit.z) * 1.01) / d
  }
  player.z = T.MathUtils.clamp(player.z, -8.22, 7.36)
  player.x = T.MathUtils.clamp(player.x, -5.66, Math.min(4.5, shore(player.z) - 1.4))
  player.z = Math.max(player.z, -8.41 - player.x * 0.43, player.x * 1.04 - 8.42)
  player.z = Math.min(player.z, 0.89 * player.x + 9.52)
  player.x = Math.max(player.x, -2.87 - Math.max(0, -player.z - 0.21) * 1.13)
  // Leave the customer lane clear.
  player.z = Math.min(player.z, 6.1 - 0.23 * (player.x - 0.35))
  // Keep the walkable route in front of the projecting roof and trees.
  const clearance = Math.max(0, -player.z - 1.42) + Math.max(0, player.z - 3.1)
  player.x = Math.min(player.x, 1.31 + clearance * 0.72)

  const [px, pz] = localXZ(bed)
  const lift = 0.543 * squash((2.61 - Math.abs(px)) * 2.4) * squash((2.23 - Math.abs(pz)) * 2.4)
  player.y += (lift - player.y) * (1 - Math.exp(-dt * 18))
  travel
    .set(player.x - oldX, player.z - oldZ)
    .multiplyScalar(1 / (dt * speedLimit))
    .clampLength(0, 1)
  const moving = travel.length() * speedLimit
  if (target && (Math.hypot(player.x - target.x, player.z - target.y) < 0.06 || moving < 0.05)) target = null
  speed += (squash(moving / 6.1) - speed) * (1 - Math.exp(-dt * 14))
  if (speed < 0.085 && !target && direction.lengthSq() < 0.001) {
    const yaw = 0.443 - face
    face += Math.atan2(Math.sin(yaw), Math.cos(yaw)) * (1 - Math.exp(-dt * 3.4))
  }
  let steering = 0
  if (speed > 0.085 && velocity.lengthSq() > 0.02) {
    const yaw = Math.atan2(velocity.x, velocity.y) - face
    const angle = Math.atan2(Math.sin(yaw), Math.cos(yaw))
    steering = T.MathUtils.clamp(angle, -1, 1) * speed
    face += T.MathUtils.clamp(angle * (1 - Math.exp(-dt * 18)), -14 * dt, 14 * dt)
  }
  turn += (steering - turn) * (1 - Math.exp(-dt * 13))
  const previousStep = Math.floor(phase / PI + 0.5)
  phase += speed * 14.6 * dt
  hero.base.position.copy(player)
  hero.root.rotation.y = face
  const rewardJump = Math.sin(PI * squash((clock - line.completedAt) * 2.65))
  hero.animate(clock, phase, speed, rewardJump * 0.3, turn)
  if (speed > 0.33 && Math.floor(phase / PI + 0.5) !== previousStep && rewardJump < 0.1) {
    const planted = hero.feet[1 - (previousStep % 2)]
    planted.foot.getWorldPosition(pos)
    particles(pos.x, player.y + 0.057, pos.z, 4, true)
  }
}
// The practice round borrows the scene. The Adventure queue, timers and inventory
// are frozen in memory, and only Adventure can submit actions or change the balance.
let adventureState
function swapRound(round) {
  stopMovement()
  line = round.line
  showCrop()
  clock = round.clock
  inventory = round.inventory
  flights = round.flights
  player.copy(round.player)
  plots.forEach((p, i) => {
    p.ready = round.ready[i]
  })
  nextSale = round.nextSale
  nextHarvest = round.nextHarvest
  payout = 0
  shownOrder = -1
  velocity.set(0, 0)
  speed = 0
  face = round.face
  updateStack = carrotStack(load.length)
  for (const f of [...delivery, ...coinFx, ...dust]) {
    f.age = 1
    hide(f.model ?? f.o)
  }
  updateLevel()
  $('total').textContent = round.coins
  $('toast').className = ''
  $('gear').disabled = $('wallet').disabled = $('mode-button').disabled = false
}
const gameModes = modes({
  account,
  roster,
  stopMovement,
  enterPractice() {
    adventureState ??= {
      line,
      clock,
      inventory,
      flights,
      player: player.clone(),
      ready: plots.map((p) => p.ready),
      nextSale,
      nextHarvest,
      face,
      coins: roster.coins,
    }
    swapRound({
      line: market(customers.length),
      clock: 0,
      inventory: 4,
      flights: new Map(),
      player: new T.Vector3(0, 0, 0.81),
      ready: plots.map(() => 0),
      nextSale: 0,
      nextHarvest: 0,
      face: 0.56,
      coins: 0,
    })
  },
  leavePractice() {
    swapRound(adventureState)
    adventureState = null
  },
})
function harvest() {
  for (const [i, p] of plots.entries()) {
    const growth = squash((clock - p.ready + 0.85) * 1.25)
    p.model.scale.setScalar(Math.max(0.001, 1.225 * growth))
    p.model.rotation.z = 0.14 * Math.cos(i) + 0.053 * Math.sin(i + clock * 2)
    if (
      p.ready > clock ||
      clock < nextHarvest ||
      distance(p) > harvestRadius ||
      inventory >= capacity ||
      !line.canPick(i, inventory)
    )
      continue
    if (!gameModes.active) account.record('pick', player, previous, i)
    nextHarvest = clock + harvestDelay
    p.ready = clock + (line.potatoes ? 6 : regrow) / (!gameModes.active && saved?.worker ? 2 : 1)
    p.model.scale.setScalar(0.001)
    flights.set(inventory, { at: clock, from: p.model.position.clone() })
    inventory++
    note(370 * 2 ** (inventory / 12))
    particles(p.x, 0.8, p.z, 4)
  }
}
function updateLevel() {
  level = levelFor(line.sales)
  capacity = capacityFor(line.sales)
  $('level').textContent = level
  $('progress').style.width = ((line.sales % 3) * 33.33 || 12) + '%'
}
updateLevel()
// The last two starter carrots fly to the backpack on first arrival.
if (!saved || (account.local && saved.rev === 0)) {
  inventory = 2
  for (let i = 0; i < 2; i++) {
    const p = plots[plots.length - 5 - i]
    p.ready = regrow
    flights.set(inventory++, { at: 0.17 + i * 0.26, from: p.model.position.clone(), duration: 1.04 })
  }
}
const pos = new T.Vector3()
function stack(dt) {
  const links = updateStack(
    dt,
    roster.current.rack.getWorldPosition(pos),
    travel.x,
    travel.y,
    phase,
    speed,
    face,
    clock,
  )
  if (producing()) chapter.stack(links, displayStock)
  for (const [i, o] of load.entries()) {
    arc(i, null)
    if (i >= inventory) {
      hide(o)
      continue
    }
    const link = links[i]
    pos.copy(link.position)
    const flight = flights.get(i)
    let spin = 0
    if (flight) {
      const t = squash((clock - flight.at) / (flight.duration || 0.47))
      arc(i, flight.from, pos, flight.duration ? 1.52 : 1.36, t)
      pos.lerp(flight.from, 1 - t)
      pos.y += (flight.duration ? 1.52 : 1.36) * Math.sin(PI * t)
      if (t > 0 && t < 0.96 && Math.random() < dt * 19) particles(pos.x, pos.y, pos.z, 1)
      spin = (1 - t) * PI * 0.6
      if (t === 1) {
        flights.delete(i)
        particles(pos.x, pos.y, pos.z, 3)
      }
    }
    o.position.copy(pos)
    o.rotation.set(0.1 + link.pitch, 0.13 * Math.sin(i * 2), -PI * 0.5 + spin + link.tilt, 'ZXY')
    o.scale.setScalar(1.384)
  }
}
function updateCustomers() {
  const eggs = producing() && stage === 2
  for (const customer of line.customers) {
    const pose = line.pose(customer, clock)
    rabbits[customer.id].animate(clock, pose, eggs || customer.potatoes)
  }
  if (eggs) {
    const due = eggsDue(account.state)
    if (due !== shownOrder) {
      shownOrder = due
      $('need').textContent = due
      orderUI.setAttribute('aria-label', due + (due === 1 ? ' egg' : ' eggs'))
      pop(orderUI)
    }
    return
  }
  if (producing()) return
  const remaining = line.bubble(clock) === line.front() ? line.remaining : 0
  if (remaining === shownOrder) return
  shownOrder = remaining
  $('need').textContent = remaining || '✓'
  orderUI.classList.toggle('potatoes', line.potatoes)
  orderUI.setAttribute('aria-label', copy.order(remaining, line.potatoes))
  pop(orderUI)
}
function trade() {
  if (payout || distance(sale) > saleRadius || !inventory || clock < nextSale || flights.size) return
  const item = delivery.find((v) => v.age >= 1)
  if (!item || !line.send(clock)) return
  if (!gameModes.active) {
    account.record('give', player, previous)
    $('mode-button').disabled = true
  }
  nextSale = clock + throwDelay
  item.age = 0
  item.from.copy(load[--inventory].position)
  item.rotation.copy(load[inventory].rotation)
  hide(load[inventory])
}
async function receive() {
  note(600 + (line.front().received + 1) * 80)
  const reward = line.land(clock)
  if (!reward) {
    if (!delivery.some((f) => f.age < 1)) $('mode-button').disabled = false
    return
  }
  showCrop()
  if (gameModes.active) {
    toast(gameModes.sold(line.sales))
    updateLevel()
    note(987, 0.11)
    particles(rabbit.x, 1.18, rabbit.z, 11)
    return
  }
  payout = reward
  if (!account.offline) {
    $('gear').disabled = $('wallet').disabled = true
    const confirmed = await account.settle()
    if (confirmed === undefined) return
    payout = confirmed - roster.coins
    if (payout !== reward) {
      location.reload()
      return
    }
  }
  for (let i = 0; i < payout; i++) coinFx[i].age = -0.08 - i * 0.024
  note(987, 0.11)
  note(1318, 0.2, 0.31)
  particles(rabbit.x, 1.18, rabbit.z, 11)
}
function effects(dt) {
  for (const f of delivery) {
    if (f.age >= 1) continue
    f.age = Math.min(1, f.age + dt * 2.35)
    const o = f.model
    const target = rabbits[line.front().id].landing.getWorldPosition(pos)
    o.position.copy(f.from).lerp(target, f.age)
    o.position.y += 1.22 * Math.sin(PI * f.age)
    o.rotation.copy(f.rotation)
    o.rotation.z += f.age * 2
    o.scale.setScalar(1.384 - 0.744 * f.age)
    if (f.age >= 1) {
      hide(o)
      receive()
    }
  }
  for (const [i, f] of coinFx.entries()) {
    if (f.age >= 1) continue
    f.age += dt * 1.67
    if (f.age < 0) continue
    const a = f.age,
      o = f.model
    const startX = counter.x - 0.46 + Math.sin(i * 2) * 0.49,
      startZ = counter.z + 0.54 + Math.cos(i) * 0.27
    o.position.set(
      startX + (player.x - startX) * a,
      1.33 + 1.39 * Math.sin(a * PI) - a * 0.57,
      startZ + (player.z - startZ) * a,
    )
    o.rotation.set(1.29, 0, 0)
    o.rotation.y = 5 * a + i * 0.3
    if (a >= 1) {
      hide(o)
      roster.earn()
      if (i % 5 === 0) pop($('cash'))
      if (i === payout - 1) {
        $('gear').disabled = $('wallet').disabled = $('mode-button').disabled = false
        const milestone = gameModes.sold(line.sales)
        updateLevel()
        if (line.sales % 3 === 0) {
          pop($('level').parentElement)
          toast(level <= 4 ? copy.capacity(capacity, line.hills) : copy.level(level))
        } else if (line.sales === 1 && !account.offline && !account.wallet) {
          void account.finishTrial()
        } else
          toast(
            line.hills
              ? '+' + payout + ' coins · Pick ' + line.remaining + (line.potatoes ? ' potatoes' : ' carrots')
              : line.sales === 1
                ? copy.harvest(line.remaining)
                : copy.coins(payout),
          )
        if (milestone) toast(milestone)
        payout = 0
      }
    }
  }
  for (const [i, f] of dust.entries()) {
    if (f.age >= 1) continue
    f.age += dt * 2.41
    f.o.position.addScaledVector(f.v, dt)
    f.o.scale.setScalar(Math.max(0.001, Math.sin(f.age * PI)) * (i >= 40 ? 0.89 : 1))
    f.o.rotation.x = -pitch
    if (f.age >= 1) hide(f.o)
  }
  showSparks(stars)
  if (clock >= toastEnd) $('toast').className = ''
}
let previous = performance.now()
let avgFrame = 0.016
let qualityCheck = 3
function adjustQuality(dt) {
  avgFrame = 0.96 * avgFrame + 0.04 * dt
  if (clock < qualityCheck) return
  qualityCheck = clock + 4
  if (avgFrame > 0.033 && renderer.getPixelRatio() > 1.1) {
    renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() * 0.78))
  }
}
function frame(now) {
  const dt = Math.max(0.001, Math.min((now - previous) / 1000, 0.066))
  previous = now
  gameModes.tick()
  if (paused()) {
    work?.refreshMenu()
    requestAnimationFrame(frame)
    return
  }
  clock += dt
  time.value = clock
  if (sails) sails.rotation.z = 0.62 - clock * 0.48
  adjustQuality(dt)
  walk(dt)
  if (chapter) chapter.g.scale.setScalar(producing() ? 1 : 0.0001)
  if (producing()) {
    work.tick()
    chapter.update(account.state, clock, Math.floor(Date.now() / 1000))
    for (const p of plots) p.model.scale.setScalar(0.001)
  } else harvest()
  stack(dt)
  if (!producing()) trade()
  effects(dt)
  updateCustomers()
  roster.current.sync()
  sync()
  updateCamera(dt)
  render(scene)
  requestAnimationFrame(frame)
}
function pack(state, preferred) {
  displayStock = []
  const ids = state.stock.map((_, id) => id).filter((id) => state.stock[id])
  if (ids.includes(preferred)) ids.sort((a, b) => Number(b === preferred) - Number(a === preferred))
  for (let n = 0; n < 5; n++)
    for (const id of ids) if (n < state.stock[id] && displayStock.length < 5) displayStock.push(id)
}
if (chapter) {
  if (stage === 2) line.front().received = eggOrder(saved) - eggsDue(saved)
  else pack(saved)
  work = production({
    account,
    player,
    stop: stopMovement,
    walk(x, z) {
      unlock()
      target = new T.Vector2(x, z)
    },
    changed(old, state, job) {
      if (stage === 2) {
        chapter.changed(old, state, job)
        line.front().received = state.sales > old.sales ? eggOrder(old) : eggOrder(state) - eggsDue(state)
      } else pack(state, job.product)
      const reward = state.coins - old.coins
      if (state.sales > old.sales) {
        if (line.sales < state.sales) line.advance(clock)
        updateLevel()
        pop($('cash'))
      }
      $('total').textContent = state.coins
      particles(player.x, 1, player.z, 12)
      note(reward > 0 ? 987 : 650)
      const milestone = gameModes.updated()
      if (milestone) toast(milestone)
      else if (reward > 0)
        toast((state.active === 9 && state.extra > old.extra ? 'Special! ' : '') + copy.coins(reward))
      else if (job.op === 8) toast('Upgrade complete!')
      else if (job.op === 7) toast(stage === 2 ? 'Eggs delivered' : 'Basket updated')
      if (state.active === 9 && old.sales < 100 && state.sales === 100) {
        for (let j = 0; j < 12; j++)
          setTimeout(
            () => particles(player.x + Math.random() * 5 - 2.5, 2 + Math.random() * 2, player.z, 20),
            j * 260,
          )
      }
    },
  })
}
frame(previous)
account.init?.(roster, stopMovement)
