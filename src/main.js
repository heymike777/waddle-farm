import { preferences, installSettings, guide, celebrate } from './preferences.js'
import { note, sound, unlock } from './sound.js'
import { track, setArea } from './telemetry.js'
import './depot.css'
import { estateLabels, stallOrder } from './estate-labels.js'
import { frameBudget, fieldView } from './field-render.js'
import { estateView, visibleZone, followDepth } from './estate-view.js'
import { rowDepth, bridgeX, south, across, adjacent, offset, bridgeBounds } from './roads.js'
import { detour } from './depot-workers.js'
import { logistics, depotSigns } from './depot.js'
import { entrances } from './warehouse.js'
import { openRoom, keepInRoom, roomTarget } from './warehouse-room.js'
import { sitesAt, quote, hireOp, couriers, gardenRequest } from './supply.js'
import { assistant, stepAssistant } from './assistant.js'
import {
  capacity as bagCapacity,
  upgradePad,
  backpackContents,
  bagOrder,
  potatoes,
  grass,
} from './backpack.js'
import { isHire, onShift, timeLeft, shiftLabel, bagStep, helperSlot } from './economy.js'
import { resolveWorkers } from './worker-motion.js'
import { shopper } from './shoppers.js'
import { farmhand, handAction, stepHand, storedBasket } from './farmhand.js'
import { penHand, stepPenHand } from './pen-hands.js'
import { penObstacles, penRoute, resolveFences } from './pen-fences.js'
import { feeder, basket, eggLabel, eggOrder } from './coop.js'
import { district, districtMarket } from './district.js'
import { shiftClock } from './shift-clock.js'
import { workshop, workshopBounds, onIsland, bridge, landing } from './workshop.js'
import { freight } from './truck-art.js'
import { freightPanel } from './freight.js'
import { farmMap } from './farm-map.js'
import { dock, cargoDue, canUnloadAt } from './truck.js'
import { catalog } from './catalog.js'
import { landMarker, landPlatform } from './land.js'
import { route, rank, neighbour, pads, padPrice, unlocked, landPad, onLandPad, landCost } from './estate.js'
import { farms, hints, icons, deliveredCarrots } from './chapter.js'
import { cargoModels, showBag } from './bag-display.js'
import { improvement } from './improvements.js'
import { production } from './production.js'
import { buildSites } from './work-sites.js'
import { modes } from './modes.js'
import { connectFarm } from './account.js'
import {
  capacityFor,
  levelFor,
  harvestRadius,
  saleRadius,
  harvestDelay,
  throwDelay,
  gardenDelayMs,
  speedLimit,
} from './rules.js'
import { sparkles, trails } from './sparkle.js'
import { copy } from './en.js'
import * as T from 'three'
import { group, box, ball, cyl, ring, bake, PI, disposeModel } from './toys.js'
import { softLight } from './light.js'
import { farmBounds, laneZ, shore, span, workshopStart, dockStart } from './grounds.js'
import { farm, bed, counter, sale, terrain } from './farm.js'
import { characters } from './characters.js'
import { carrotStack, cargoLayout } from './cargo.js'
import { carrot, potato, customers } from './animals.js'
import {
  orderSize,
  market,
  customerSpot,
  largestOrder,
  potatoPrice,
  queueDelay,
  throwDuration,
} from './market.js'

const $ = (id) => document.getElementById(id)
const account = await connectFarm()
if (!account) await new Promise(() => {}) // Recovery dialog owns the page until reload.
let saved = account.state
let hills = saved?.active === 1
let stage = saved?.active ?? 0
setArea(stage)
if (account.demo) track('demo')
else if (!account.local && account.wallet) track('resume')
let movingZone = false,
  purchasing = false
let work, room
const producing = () => work && !gameModes.active
const paused = () =>
  movingZone ||
  roster.paused ||
  $('account').open ||
  $('options').open ||
  $('oven-menu').open ||
  $('connection').open ||
  $('freight').open ||
  $('farm-map').open ||
  gameModes.paused
const canvas = $('game'),
  scene = new T.Scene()
canvas.setAttribute('aria-label', copy.controls)
const mobile = navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: !mobile,
  alpha: false,
  powerPreference: 'high-performance',
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
const sun = new T.DirectionalLight(0xfff3e5, 2.74)
sun.position.set(-7.37, 11, 3.78)
sun.castShadow = true
sun.shadow.mapSize.setScalar(mobile ? 1024 : 2048)
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.5, far: 36 })
sun.shadow.bias = -0.0002
sun.shadow.normalBias = 0.018
sun.shadow.radius = 4.5
scene.add(sun, new T.HemisphereLight(0xfffaff, 0xffceac, 1.52))
scene.add(sun.target)
const rim = new T.DirectionalLight(0xfff3cf, 1.28)
rim.position.set(1, 3, -6)
scene.add(rim)
const camera = new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 95)
const render = softLight(renderer, camera)
const budget = frameBudget()
let renderRoom
let width, height, viewW, viewH, pitch, foreshorten, portrait
function applyQuality() {
  const level = budget.level
  const limit = mobile ? [1.5, 1.25, 1] : [2, 1.6, 1.25]
  renderer.setPixelRatio(Math.min(limit[level], devicePixelRatio, Math.sqrt(3300000 / (width * height))))
  const resolution = (mobile ? 1024 : 2048) * [1, 0.75, 0.5][level]
  if (sun.shadow.mapSize.x !== resolution) {
    sun.shadow.mapSize.setScalar(resolution)
    sun.shadow.map?.dispose()
    sun.shadow.map = null
  }
}
function resize() {
  width = innerWidth
  height = innerHeight
  const aspect = width / height
  portrait = T.MathUtils.smoothstep(1 / aspect, 0.64, 1.71)
  pitch = 0.56 + 0.17 * portrait
  foreshorten = Math.sin(pitch)
  camera.rotation.x = -pitch
  viewH = Math.max(8.4 / aspect, 11.85 + 3.95 * portrait)
  viewW = viewH * aspect
  applyQuality()
  renderer.setSize(width, height, false)
  Object.assign(camera, { left: -viewW / 2, right: viewW / 2, top: viewH / 2, bottom: -viewH / 2 })
  camera.updateProjectionMatrix()
}
resize()
const world = new T.Group(),
  actors = new T.Group()
const zones = new Map()
const original = !saved && farm(scene, world, false, actors)
const time = original ? original.time : terrain(scene, false, true)
let chapter, plots, shoppers, line, practice
function selectZone(zone) {
  ;({ plots, shoppers, line, chapter } = zone)
}
function ensureZone(i) {
  if (!zones.has(i)) {
    const zone = district(i, account.state.fields[i])
    zones.set(i, zone)
    scene.add(zone.scene)
  }
  return zones.get(i)
}
if (saved) selectZone(ensureZone(stage))
else {
  plots = original.plots
  line = market(customers.length)
  shoppers = line.customers.map(({ id }) => shopper(actors, id))
}
const roster = await characters(scene, renderer, stopMovement, account, visitWorkshop)
const waterfront = new T.Group()
if (saved) scene.add(waterfront)
const drawWorkshop = saved && workshop(waterfront)
const player = new T.Vector3(saved?.position.x ?? 0, 0, saved?.position.z ?? 0.81)
const truck =
  saved?.version === 3 && freightPanel(account, roster, stopMovement, visitTruck, () => carried(inventory))
installSettings(stopMovement)
if (truck) farmMap(account, roster, stopMovement, player, navigate)
async function navigate(id) {
  if (room || paused() || gameModes.active || !canSupply()) return toast('Finish your current action first')
  if (id === 'shop') return visitWorkshop()
  if (id === 'dock') return visitTruck()
  if (!unlocked(account.state, id)) return
  if (stage !== id) await travelTo(id)
  if (stage !== id) return
  if (atWorkshop()) leaveWorkshop()
  else aim(0, 0.81)
}
let road,
  dockHold = 0,
  lastTrip =
    saved?.active === 0 && Math.hypot(player.x - dock.x, player.z - dock.z) < 0.72
      ? saved.truck?.day
      : undefined
const atDock = () => atWorkshop() && player.x > dockStart
const atWorkshop = () => saved && stage === 0 && !gameModes.active && player.x > workshopStart
window.addEventListener('resize', () => {
  resize()
  if (paused()) {
    if (room) {
      room.project(account.state, 0)
      renderRoom(room.scene)
    } else {
      updateCamera(0)
      render(scene)
    }
  }
})
const focus = new T.Vector3(0.22, 0, -1.49)
const orderUI = $('order')
function updateCamera(dt) {
  const k = 1 - Math.exp(-dt * 5.2)
  const inset = Math.max(1.3, viewW * 0.5 - 0.95)
  let follow = T.MathUtils.clamp(
    player.x * 0.5 + 0.4 * portrait + 0.62 * squash((player.z - 1) / 3),
    player.x - inset,
    player.x + inset,
  )
  if (saved && !gameModes.active) follow += (player.x - follow) * squash((Math.abs(player.x) - 2.5) / 3)
  const entrance = saved?.depot && !gameModes.active && entrances.get(stage)
  if (entrance && portrait) {
    const near = 1 - T.MathUtils.smoothstep(distance(entrance), 3.2, 4.9)
    const inset = viewW / 2 - 1.98
    const framed = T.MathUtils.clamp(follow, entrance.x - inset, entrance.x + inset)
    follow += (framed - follow) * portrait * near
  }
  if (inPen() && portrait) {
    // Leave room for the animal and price beside the west arrow on narrow screens.
    const pad = buildSites[stage][0]
    const near = 1 - T.MathUtils.smoothstep(distance(pad), 2.8, 4.1)
    follow = Math.min(follow, follow + (pad.x + viewW / 2 - 1.65 - follow) * portrait * near)
  }
  const island = atWorkshop() && onIsland(player)
  if (island) follow = player.x < 15 ? 12.75 + 0.4 * (player.x - 12.75) : Math.min(21.42, player.x + 0.5)
  focus.x += (follow - focus.x) * k
  sun.target.position.x = focus.x
  sun.position.x = sun.target.position.x - 7.37
  focus.z +=
    (followDepth(player.z, saved && !gameModes.active && unlocked(account.state, across(stage))) -
      0.81 * 0.63 -
      0.42 -
      0.83 * portrait -
      (atWorkshop() ? 0 : Math.max(0, Math.min(8, items.length) - 5) * (0.81 - 0.57 * portrait)) -
      focus.z) *
    k
  sun.target.position.z = focus.z
  sun.position.z = focus.z + 3.78
  camera.position.set(focus.x, Math.sin(pitch) * 25, focus.z + Math.cos(pitch) * 25)
  camera.updateMatrixWorld()
  // Unpin offscreen labels as the player enters a through road. On the
  // boundary both farms use the same world anchors, even in portrait.
  const exit = saved && !gameModes.active
  const road = exit && unlocked(account.state, adjacent(stage, player.x > 0))
  const river = exit && unlocked(account.state, across(stage)) && (south(stage) ? player.z < 0 : player.z > 0)
  const pin = T.MathUtils.smoothstep(
    Math.min(road ? span / 2 - Math.abs(player.x) : 3, river ? rowDepth / 2 - Math.abs(player.z) : 3),
    0.5,
    2.5,
  )
  if (inPen()) {
    const nearby = distance(feeder) < 1.65
    const feed = projectPoint({ x: feeder.x + (nearby ? 1.92 : 0), z: feeder.z }, 1.38)
    const anchor = projectPoint({ x: basket.x, z: basket.z + 0.62 }, 0)
    for (const [label, p] of [
      [$('trough-label'), feed],
      [$('basket-label'), anchor],
    ]) {
      label.style.left = T.MathUtils.lerp(p.x, Math.max(label.offsetWidth / 2 + 6, p.x), pin) + 'px'
      label.style.top = p.y + 'px'
    }
  }
  if (saved) projectSigns()
  depotUI?.project(!gameModes.active && !atWorkshop() ? account.state : null, player, projectPoint)
  if (producing()) work.project(projectPoint, width / viewW, pin)
  const buyer = shoppers[line.bubble(clock).id].base.position
  const close = 1 - squash((distance(customerSpot) - 1.75) / 1.1)
  const { x, y } = projectPoint(
    { x: buyer.x - 0.129 + close * 0.63, z: buyer.z - 0.394 },
    (inPen() || stage === 7 ? 2.12 : 2.51) + 0.23 * close,
  )
  const maxX = width - orderUI.offsetWidth / 2 - 9
  orderUI.style.left = T.MathUtils.lerp(x, Math.min(x, maxX), pin) + 'px'
  orderUI.style.top =
    T.MathUtils.lerp(y, T.MathUtils.clamp(y, orderUI.offsetHeight + 12, height - 36), pin) + 'px'
  orderUI.classList.toggle('edge', x > width && pin > 0)
}

function projectPoint(point, h, delta) {
  const p = pos.set(point.x + (delta?.x ?? 0), h, point.z + (delta?.z ?? 0)).project(camera)
  return { x: ((1 + p.x) * width) / 2, y: ((1 - p.y) * height) / 2 }
}
// Dynamic instances keep their geometry when switching crop or entering practice.
const luggage = new T.Group(),
  personal = new T.Group()
scene.add(personal)
function crop(parent = actors) {
  if (!saved) return carrot(parent)
  const root = group(parent)
  root.veg = carrot(root)
  root.spud = potato(root)
  return root
}
function showCrop(o, potatoes) {
  if (!o.spud) return
  o.veg.scale.setScalar(potatoes ? 0.001 : 1)
  o.spud.scale.setScalar(potatoes ? 1 : 0.001)
}
function restorePlots() {
  for (const [i, p] of plots.entries()) {
    if (!p.model) {
      p.model = carrot(actors)
      p.model.position.set(p.x, 0.554, p.z)
      p.model.rotation.set(0.16 * Math.sin(i), i * 0.54, 0.21 * Math.cos(i))
    }
    p.ready = saved && !chapter ? saved.ready[i] : 0
  }
}
function hide(o) {
  o.position.y = -60
}
const load = Array.from({ length: 10 }, () => crop(luggage))
const cargo = saved && cargoModels(luggage)
let updateStack = carrotStack(bagOrder.length)
let items = [],
  contents = [],
  shownLimit,
  shownFrontier
const delivery = Array.from({ length: 6 }, () => {
  const model = crop()
  hide(model)
  return { model, age: 1, from: new T.Vector3(), rotation: new T.Euler() }
})
const coinFx = Array.from({ length: largestOrder * potatoPrice }, () => {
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
const badges = [$('bag-pad'), $('hire-pad')]
const shiftClocks = saved && [shiftClock(scene, pads[1]), shiftClock(scene, pads[1])]
const routes = [$('west'), $('east')]
const signs = ['🥕', '🥔', '🥚', '🐑', '🥣', '🥛', '🥐', '🍯', '🌾', '🎉']
let hold = 0,
  latched = pads.findIndex((p) => player.distanceTo(new T.Vector3(p.x, 0, p.z)) < 0.75),
  walkTarget
if (latched >= 0) hold = 1
const places = pads.map((p) => new T.Vector3(p.x, 0.12, p.z))
const payment = Array.from({ length: 12 }, (_, i) => {
  const o = group(luggage, 0, -60, 0)
  cyl(o, 0xf6a010, 0, 0, 0, 0.144, 0.049)
  ring(o, 0xffed58, 0, 0.033, 0, 0.11, 0.018)
  return o
})
function enableControls(enabled) {
  for (const id of ['mode-button', 'gear', 'wallet', 'truck-button', 'map-button']) $(id).disabled = !enabled
}
async function travelTo(next, crossing = false) {
  if (
    movingZone ||
    settlingHand ||
    delivery.some((f) => f.age < 1) ||
    purchasing ||
    work?.busy ||
    payout ||
    !unlocked(account.state, next) ||
    next === stage
  )
    return
  movingZone = true
  enableControls(false)
  if (!crossing) stopMovement()
  const state = await account.travel(next)
  if (!state) {
    movingZone = false
    enableControls(true)
    return
  }
  const shift = offset(next, stage)
  saved = state
  stage = next
  setArea(stage)
  track('travel')
  $('opening').hidden = true
  hills = stage === 1
  const zone = ensureZone(stage)
  // Keep the same shoppers (including departures) when walking into view.
  if (zone.line.sales !== saved.sales) zone.line = districtMarket(stage, saved)
  selectZone(zone)
  if (crossing) {
    player.x += shift.x
    player.z += shift.z
    focus.x += shift.x
    focus.z += shift.z
    if (target) {
      target.x += shift.x
      target.z += shift.z
    }
  } else {
    // A rapid map round trip must respect the last confirmed movement origin.
    const last = saved.position
    if (last.at && Date.now() - last.at < (last.x > dockStart ? 4200 : 2200)) player.set(last.x, 0, last.z)
    else player.set(0, 0, 0.81)
    focus.set(0.22, 0, -1.49)
    velocity.set(0, 0)
  }
  if (crossing && walkTarget !== undefined) {
    if (shift.z) aim(bridgeX, laneZ, { x: -0.2, z: laneZ })
    else aim(-0.2, laneZ)
  }
  latched = pads.findIndex((p) => distance(p) < 0.75)
  hold = latched < 0 ? 0 : 1
  depositTime = 0
  landLatched = onLandPad(player)
  inventory = chapter ? 0 : saved.inventory
  nextSale = chapter ? 0 : clock + (saved.throwAt - Date.now()) / 1000
  nextHarvest = chapter ? 0 : clock + (saved.pickAt - Date.now()) / 1000
  shownOrder = -1
  flights.clear()
  updateStack = carrotStack(bagOrder.length)
  restorePlots()
  mountWork()
  roster.syncCoins()
  gameModes.moved(state)
  updateLevel()
  refreshBag()
  enableControls(true)
  movingZone = false
  toast(farms[stage])
  guideUntil = clock + 8
}
// One physical bridge per pair. All use the same static instance batches.
const riverBridges = route.filter(south).map((i) => {
  const riverBridge = group(actors, bridgeX, -60, 0)
  for (let n = -7; n <= 7; n++) {
    box(riverBridge, n % 2 ? 0xfbaf48 : 0xe98b37, 0, 0.065, n * 0.38, 2.38, 0.16, 0.37, 0.045)
    for (const side of [-1, 1])
      if (n % 3 === 0) cyl(riverBridge, 0x964719, side * 1.08, 0.32, n * 0.38, 0.115, 0.72)
  }
  for (const side of [-1, 1]) box(riverBridge, 0xffc460, side * 1.08, 0.58, 0, 0.14, 0.15, 5.25)
  return { i, riverBridge }
})
const land = landPlatform(actors)
const landCenter = new T.Vector3(landPad.x, 0.27, landPad.z)
let depositTime = 0,
  landLatched = onLandPad(player)
function hasPlot() {
  const s = account.state
  return !gameModes.active && s.version === 3 && rank(stage) === s.frontier && neighbour(stage) !== undefined
}
function walkToPlot() {
  if (paused() || purchasing || !hasPlot()) return
  stopMovement()
  unlock()
  landLatched = false
  aim(landPad.x, landPad.z)
}
async function visitWorkshop() {
  if (!saved || gameModes.active || movingZone || purchasing || work?.busy) return
  stopMovement()
  if (stage !== 0) await travelTo(0)
  if (stage !== 0) return
  if (onIsland(player)) return aim(landing.x, landing.z)
  if (atWorkshop()) return aim(bridge.x, bridge.z, landing)
  aim(Math.min(2, player.x), bridge.z, { ...bridge, next: landing })
}
async function visitTruck() {
  if (!truck || paused() || gameModes.active || purchasing || work?.busy) return
  unlock()
  stopMovement()
  if (stage !== 0) await travelTo(0)
  if (stage !== 0) return
  lastTrip = undefined
  dockHold = 0
  if (player.x > 17.32) return aim(dock.x, dock.z)
  const approach = { x: 17.65, z: 0.91, next: dock }
  if (player.x > bridge.x) return aim(Math.max(player.x, 11.3), 1, approach)
  const lane = { ...bridge, next: approach }
  if (atWorkshop()) return aim(bridge.x, bridge.z, approach)
  aim(Math.min(2, player.x), bridge.z, lane)
}

async function deliverTruck(trip) {
  const action = { x: player.x, z: player.z, at: account.frameTime(previous), day: trip.day }
  // Wait for the same travel window as the program after switching zones.
  if (!canUnloadAt(account.state.fields[0], action)) return
  purchasing = true
  enableControls(false)
  const state = await account.unload(action)
  enableControls(true)
  purchasing = false
  if (!state) return
  inventory = state.inventory
  refreshBag()
  const next = truck.trip()
  const earned = next.total - trip.total
  if (earned > 0) {
    road.drop(
      clock,
      next.loaded.flatMap((n, i) => (n > trip.loaded[i] ? [i] : [])),
    )
    track('truck')
    toast((next.full ? 'Truck full! ' : '') + '+' + earned + ' 💎', 3)
    pop($('truck-button'))
    if (next.completed > trip.completed) void roster.truckReward(trip.completed)
    particles(dock.x, 1.2, dock.z, 18)
    for (const [i, hz] of [659, 830, 988, 1318].entries()) note(hz, i * 0.11)
  } else {
    // Keep the cargo and require a new visit or tap to retry.
    dockHold = -1
    toast(next.day !== trip.day ? 'The truck has changed' : 'Cargo kept · Tap Unload to retry')
  }
}

function updateTruck(dt, visible) {
  const trip = truck.trip()
  if (visible) road ??= freight(waterfront)
  road?.draw(visible, clock, trip)
  const sign = $('dock-sign')
  sign.hidden = !atDock()
  if (sign.hidden) {
    dockHold = 0
    lastTrip = undefined
    return
  }
  void truck.syncTime()
  const close = distance(dock) < 0.72
  const amount = cargoDue(trip, carried(inventory)).reduce((a, b) => a + b, 0)
  const label = trip.full
    ? 'Truck sent ✓'
    : close && !amount
      ? '💎 ' + trip.score + ' this week'
      : amount
        ? 'Unload · ' + amount
        : 'Bring goods'
  if (sign.textContent !== label) sign.textContent = label
  const point = pos.set(dock.x, 0.22, dock.z + 1.32).project(camera)
  sign.style.left = ((point.x + 1) * width) / 2 + 'px'
  sign.style.top = ((1 - point.y) * height) / 2 + 'px'
  if (!close) {
    dockHold = 0
    lastTrip = undefined
    return
  }
  if (lastTrip !== undefined && lastTrip !== trip.day) return
  lastTrip = trip.day
  if (
    dockHold < 0 ||
    !amount ||
    purchasing ||
    movingZone ||
    settlingHand ||
    penSaving ||
    payout ||
    trip.full ||
    !road.parked(clock)
  )
    return
  dockHold += dt
  if (dockHold >= 0.55) void deliverTruck(trip)
}
function leaveWorkshop(next = { x: 0, z: bridge.z }) {
  stopMovement()
  aim(Math.min(bridge.x, player.x), bridge.z, { x: 5, z: bridge.z, next })
}
const projectLand = landMarker(roster, walkToPlot)
function aimSign(e, x, z) {
  if (truck && atWorkshop() && Math.abs(x - dock.x) < 3 && z < dock.z + 1) {
    void visitTruck()
    return true
  }
  if (hasPlot() && onLandPad({ x, z })) {
    walkToPlot()
    return true
  }
  for (const [j, label] of badges.entries()) {
    if (label.hidden) continue
    const r = label.getBoundingClientRect()
    if (
      (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) ||
      Math.hypot(x - pads[j].x, z - pads[j].z) < 0.89 ||
      (j === 0 && Math.abs(x - pads[0].x) < 0.95 && z < pads[0].z && z > pads[0].z - 3.5)
    ) {
      if ((j === 0 || !onShift(account.state, 0)) && latched === j && hold === 1 && !purchasing) hold = 0
      aim(pads[j].x, pads[j].z)
      return true
    }
  }
  return false
}
for (const [i, el] of routes.entries()) {
  el.onclick = () => {
    if (paused() || gameModes.active || purchasing || work?.busy) return
    if (atWorkshop()) return leaveWorkshop()
    if (stage === 0 && i === 1) return void visitWorkshop()
    stopMovement()
    walkTarget = adjacent(stage, i)
    const sign = i ? 1 : -1
    // Approach the lane from beyond the pen before crossing the zone boundary.
    const exit = { x: sign * (span / 2 + 1), z: laneZ }
    if (player.x > 5.75 && player.z > 1.5) aim(player.x, laneZ, exit)
    else if (!penObstacles(stage, account.state).length) aim(Math.max(-4, Math.min(1, player.x)), laneZ, exit)
    else if (sign > 0 && player.z > 1.1 && player.x < 2) aim(1.24, 1.1, exit)
    else aim(sign * 4.65, laneZ, exit)
  }
}
const bridgeSign = document.createElement('button')
bridgeSign.className = 'cross-river'
bridgeSign.hidden = true
document.body.append(bridgeSign)
bridgeSign.onclick = () => {
  if (paused() || purchasing || work?.busy) return
  stopMovement()
  walkTarget = across(stage)
  aim(bridgeX, laneZ, { x: bridgeX, z: (south(stage) ? -1 : 1) * (rowDepth / 2 + 0.8) })
}
function navigationSign(el, text, label) {
  if (el.textContent !== text) el.textContent = text
  if (el.getAttribute('aria-label') !== label) el.setAttribute('aria-label', label)
}
function projectSigns() {
  const practice = gameModes.active
  const east = atWorkshop()
  bridgeSign.hidden = practice || east || !unlocked(account.state, across(stage))
  if (!bridgeSign.hidden) {
    navigationSign(
      bridgeSign,
      (south(stage) ? '↑ ' : '↓ ') + signs[across(stage)],
      'Cross bridge to ' + farms[across(stage)],
    )
  }
  orderUI.hidden = !!east
  const p = pos.set(landPad.x, 1.55 + 1.6 * squash(2.5 - distance(landPad)), landPad.z).project(camera)
  // The land sign and the pasture price share the same column in the pens.
  // Keep the large sign on the verge, clear of the upgrade and its animal.
  projectLand(
    account.state,
    hasPlot() && !east,
    inPen() ? 0 : ((1 + p.x) * width) / 2,
    ((1 - p.y) * height) / 2,
    depositTime > 0.42,
  )
  for (const [i, el] of routes.entries()) {
    if (!practice && stage === 0 && (i === 1 || east)) {
      el.hidden = east ? i === 1 : false
      navigationSign(el, east ? '‹ 🥕' : '🎒 ›', east ? 'Return to Carrot Valley' : 'Walk to Gear Workshop')
      continue
    }
    const next = adjacent(stage, i)
    el.hidden = practice || !unlocked(account.state, next)
    if (el.hidden) continue
    navigationSign(el, i ? signs[next] + ' ›' : '‹ ' + signs[next], 'Walk to ' + farms[next])
  }
  const now = Math.floor(Date.now() / 1000)
  let remaining = '',
    clockSign
  for (const [i, draw] of shiftClocks.entries()) {
    const field = account.state.fields[i]
    const active = !practice && unlocked(account.state, i) && onShift(field, 0, now)
    const text = active ? timeLeft(field, 0, now) : ''
    const sign = draw(text)
    const delta = offset(stage, i)
    sign.position.set(pads[1].x + delta.x, 0.34, pads[1].z + 0.69 + delta.z)
    if (i === stage && !east) {
      remaining = text
      clockSign = sign
    }
  }
  for (const [j, label] of badges.entries()) {
    const cost = stage < 2 ? padPrice(account.state, j) : 0
    const hired = j === 1 && !!remaining
    label.hidden = practice || (j === 0 ? !east || !onIsland(player) || atDock() : east || (!cost && !hired))
    if (label.hidden) continue
    // Keep the HTML tap target and accessible name aligned with the depth-tested clock.
    label.classList.toggle('world-clock', hired)
    label.style.width = hired ? (clockSign.scale.x * width) / viewW + 'px' : ''
    label.style.height = hired ? (clockSign.scale.y * height) / viewH + 'px' : ''
    const p = pos.copy(hired ? clockSign.position : places[j])
    if (!j) p.z += 0.4 + 0.98 * (1 - T.MathUtils.smoothstep(distance(pads[0]), 0.8, 1.9))
    // Keep the offer above the spinning cap and clear of the main walking lane.
    const offer = j === 1 && !hired
    if (offer) p.y = 1.16
    p.project(camera)
    const x = ((1 + p.x) * width) / 2
    label.style.left =
      !hired && x > -45 && x < width + 45 ? 'clamp(6.7em, ' + x + 'px, calc(100% - 6.7em))' : x + 'px'
    label.style.top = ((1 - p.y) * height) / 2 - (offer ? label.offsetHeight : 0) + 'px'
    label.classList.toggle('ready', roster.coins >= cost)
    label.querySelector('i').hidden = hired || !cost
    if (!j) {
      const pack = roster.backpack
      if (label.dataset.pack !== pack) {
        label.dataset.pack = pack
        label.lastElementChild.textContent =
          pack === 'none' ? 'Backpack capacity' : catalog.backpacks.find((o) => o.id === pack).name
      }
    }
    label.style.setProperty(
      '--paid',
      (latched === j && (hold < 1 || purchasing) ? Math.max(0, hold) : 0) * 100 + '%',
    )
    const text =
      !cost && !j
        ? 'Max · ' + capacity + ' each'
        : hired
          ? '⏱ ' + remaining
          : (j ? 'Hire ' + shiftLabel : capacity + ' → ' + (capacity + bagStep) + ' each') + ' · ' + cost
    if (label.firstChild.textContent !== text) label.firstChild.textContent = text
    label.setAttribute(
      'aria-label',
      hired ? 'Shift remaining ' + remaining : (j ? '' : 'Backpack · ') + text + (cost ? ' coins' : ''),
    )
  }
}
async function purchase(j) {
  purchasing = true
  enableControls(false)
  const tier = account.state.bag
  account.record('pad', player, previous, j ? 3 : upgradePad(tier))
  const confirmed = await account.settle()
  if (confirmed === undefined) return
  roster.syncCoins()
  updateLevel()
  const bonus = gameModes.sold(line.sales)
  toast(bonus || (j ? 'Farmhand hired · ' + shiftLabel : 'Backpack upgraded! ' + capacity + ' of each item'))
  particles(pads[j].x, 1, pads[j].z, 18)
  sound('build')
  track(j ? 'hire' : 'upgrade')
  enableControls(true)
  purchasing = false
}
function updatePads(dt) {
  const near = pads.findIndex((p) => distance(p) < 0.75)
  for (const o of payment) hide(o)
  if (near !== latched) {
    hold = 0
    latched = near
  }
  if (near < 0 || settlingHand || purchasing || hold >= 1 || payout || delivery.some((f) => f.age < 1)) return
  const cost = padPrice(account.state, near)
  if (!cost) {
    hold = 1
    return
  }
  if (roster.coins < cost) {
    if (hold === 0) toast('Earn ' + (cost - roster.coins) + ' more coins')
    hold = -1
    return
  }
  if (hold < 0) return
  hold = Math.min(1, hold + dt / 1.26)
  animatePayment(places[near], hold)
  if (hold >= 1) void purchase(near)
}
function animatePayment(point, hold, origin = player) {
  if (hold > 0.22)
    for (const [i, o] of payment.entries()) {
      const u = (hold - 0.22) * 2.25 - i * 0.076
      if (u < 0 || u > 1) continue
      o.position.copy(origin).lerp(point, u)
      o.position.y += 1.36 * (1 - u) + 1.08 * Math.sin(u * PI)
      o.position.x += 0.68 * Math.sin(u * PI) * (i % 2 ? 1 : -1)
      o.rotation.set(PI * u, 0, u * 6)
    }
}
const depotUI =
  saved?.depot &&
  depotSigns((x, z) => {
    if (onDepot === 0) depotHold = 0
    aim(x, z)
  })
const routesAI = saved?.depot && logistics(actors)
let onDepot = -1,
  depotHold = 0,
  depotStage = -1
function canSupply() {
  return (
    !purchasing &&
    !penSaving &&
    !settlingHand &&
    !movingZone &&
    !work?.busy &&
    !payout &&
    !delivery.some((f) => f.age < 1)
  )
}
async function sendSupply(h, zone, op, id) {
  if (!canSupply() || h.busy) return
  penSaving = true
  const manual = op <= 5 || op === 14
  if (manual) purchasing = true
  else h.busy = true
  try {
    const before = account.state
    const state = await account.supply({ zone, op, id, x: h.x, z: h.z, at: account.frameTime(previous) })
    if (!state) return
    const f = state.fields[zone]
    if (zone < 2 && op === 8) {
      const stored = h.cargo - f.hand.cargo
      storedBasket(h, f.hand.cargo)
      if (stored > 0 && stage === zone && !room)
        toast('Farmhand stored ' + stored + (zone ? ' 🥔' : ' 🥕') + ' for transport')
    }
    if (manual) {
      if (zone < 2) inventory = f.inventory
      toast(
        op === 4 ? 'Transporter 1 · 10 min' : op === 14 ? 'Transporter 2 · 10 min' : 'Both carts upgraded',
      )
      particles(player.x, 0.65, player.z, 10)
      sound('build')
      track(op === 4 || op === 14 ? 'hire' : 'upgrade', zone)
    }
    if (op === 13 && f.sales > before.fields[zone].sales) {
      zones.get(zone)?.line.advance(clock)
      track('sale', zone)
      toast('Wheat +' + (state.coins - before.coins) + ' coins')
      updateLevel()
    }
    roster.syncCoins()
    work?.syncBalance()
  } finally {
    penSaving = false
    if (manual) purchasing = false
    else h.busy = false
  }
}
function updateDepots(dt) {
  const s = account.state
  const door = entrances.get(stage)
  const j =
    door && distance(door) < 0.6
      ? 0
      : sitesAt(stage).findIndex((p, k) => k >= 4 && couriers.includes(stage) && distance(p) < 0.57)
  if (depotStage !== stage || j !== onDepot) {
    depotHold = depotStage !== stage ? 1 : 0
    depotStage = stage
    onDepot = j
  }
  if (j >= 0 && depotHold < 1 && walkTarget === undefined && !target && canSupply()) {
    const now = Math.floor(Date.now() / 1000)
    const op = j === 4 ? hireOp(s.depot, now) : j
    const cost = quote(stage, s.depot, op, now)
    if (j === 0) {
      depotHold += dt / 0.28
      if (depotHold >= 1) enterWarehouse()
    } else if (!cost) depotHold = 1
    else {
      depotHold = Math.min(1, depotHold + dt / 1.26)
      if (s.coins < cost) {
        toast('Earn ' + (cost - s.coins) + ' more coins')
        depotHold = 1
      } else {
        const p = sitesAt(stage)[j]
        animatePayment(pos.set(p.x, 0.2, p.z), depotHold)
        if (depotHold === 1) void sendSupply(player, stage, op)
      }
    }
  }
  routesAI.tick(s, dt, clock, player, sendSupply)
}
const hands = []
let settlingHand = false
function updateHands(dt) {
  if (gameModes.active || movingZone || purchasing) return
  for (let i = 0; i < 2; i++) {
    const s = account.state.fields[i]
    if (!onShift(s, 0)) {
      hands[i] = null
      continue
    }
    const h = (hands[i] ??= farmhand(s))
    const here = stage === i
    const due = here ? line.remaining : orderSize(s.sales) - s.received
    const now = account.frameTime(previous)
    const plot = stepHand(
      h,
      dt,
      due,
      (j) => (here ? plots[j].ready <= now : s.ready[j] <= now),
      here && !room ? player : null,
      routesAI && (h.canSupply || h.storing)
        ? gardenRequest(account.state.fields, i, Math.floor(now / 1000))
        : undefined,
    )
    if (plot === undefined) continue
    if (plot === 'store') {
      void sendSupply(h, i, 8)
    } else if (!here) {
      if (
        plot === 20 &&
        (now < s.throwAt ||
          (due === 1 && (settlingHand || payout || work?.busy || delivery.some((f) => f.age < 1))))
      )
        continue
      void tendNeighbour(i, h, plot, plot === 20 && due === 1)
    } else if (plot === 20) {
      trade(h)
    } else {
      const p = plots[plot]
      p.ready = now + gardenDelayMs(i === 1, true)
      p.model.scale.setScalar(0.001)
      particles(p.x, 0.92, p.z, 4)
      account.record('hand', h, previous, plot, i)
      handAction(h, plot)
    }
  }
}

// A distant garden has no live player or flight queue. Use the confirmed
// field for its next target and serialize the final payment with local sales.
async function tendNeighbour(i, h, plot, complete) {
  h.busy = true
  if (complete) {
    settlingHand = true
    enableControls(false)
  }
  const before = account.state.coins
  account.record('hand', h, previous, plot, i)
  handAction(h, plot)
  const coins = await account.settle()
  h.busy = false
  if (coins === undefined) return
  const queue = zones.get(i)?.line
  if (queue && plot === 20) {
    if (complete) queue.advance(clock)
    queue.front().received = account.state.fields[i].received
  }
  if (complete) {
    h.canSupply = true
    settlingHand = false
    enableControls(true)
    roster.syncCoins()
    work?.syncBalance()
    updateLevel()
    pop($('cash'))
    track('sale', i)
    toast('Farmhand +' + (coins - before) + ' coins')
  }
}

const staff = []
let penSaving = false

function updatePenHands(dt) {
  if (gameModes.active || movingZone || purchasing) return
  for (const zone of [2, 3, 4, 5, 6, 7, 9]) {
    const field = account.state.fields[zone]
    if (!field) continue
    const general = helperSlot[zone] >= 0
    for (let role = 0; role < (general ? 1 : 2); role++) {
      if (!onShift(field, general ? helperSlot[zone] : zone + role)) {
        if (staff[zone]) staff[zone][role] = null
        continue
      }
      const pair = (staff[zone] ??= [])
      const h = (pair[role] ??= general ? assistant() : penHand(role))
      if (
        routesAI &&
        !h.busy &&
        detour(h, zone, account.state.fields, dt, stage === zone && !room ? player : null, sendSupply)
      )
        continue
      const action = (general ? stepAssistant : stepPenHand)(
        h,
        field,
        zone,
        dt,
        Date.now(),
        stage === zone && !room ? player : null,
      )
      if (!action || penSaving || settlingHand || work?.busy || payout || delivery.some((f) => f.age < 1))
        continue
      if (stage === zone && !work.canTend(action)) continue
      void tendPen(h, action, field)
    }
  }
}

async function tendPen(h, action, old) {
  const { zone, op } = action
  penSaving = h.busy = true
  if (stage === zone) await work.tend(action)
  else {
    const sale = op === 17 || op === 27
    if (sale) {
      settlingHand = true
      enableControls(false)
    }
    const before = account.state.coins
    const state = await account.work(action)
    if (sale) {
      settlingHand = false
      enableControls(true)
    }
    if (state) {
      const field = state.fields[zone]
      const district = zones.get(zone)
      const queue = district?.line
      const earned = field.sales > old.sales
      if (zone === 2 && sale && district?.scene.visible) {
        district.chapter.eggSales.send(clock, queue, district.shoppers, old, field)
      } else if (queue && sale) {
        if (zone <= 3)
          queue.front().received = earned ? eggOrder(old) + Number(zone === 3) : field.delivered[0]
        if (zone === 5 || zone === 9) queue.front().received += deliveredCarrots(zone, old, field)
        if (earned && !(zone === 9 && action.arg)) queue.advance(clock)
      }
      if (earned) {
        track('sale', zone)
        roster.syncCoins()
        work?.syncBalance()
        updateLevel()
        pop($('cash'))
        toast(
          (zone === 2 ? 'Eggs' : zone === 3 ? 'Wool' : 'Farmhand') + ' +' + (state.coins - before) + ' coins',
        )
      }
    }
  }
  penSaving = h.busy = false
  h.wait = 0.52
  h.op = op
}

function drawHand(zone, h) {
  const { helper, pickup } = zone
  helper.base.scale.setScalar(h ? 0.94 : 0.001)
  hide(pickup)
  if (!h) return
  const picking = h.pick >= 0 && h.pick < 20 && h.wait > 0.06
  const t = squash((0.32 - h.wait) / 0.26)
  helper.animate(clock, {
    ...h,
    received: h.cargo - Number(picking),
    pickup: picking ? Math.sin(t * PI) : 0,
    throwing: h.pick === 20 ? Math.sin(t * PI) : 0,
  })
  helper.base.position.y = bedHeight(h)
  if (picking) {
    const from = zone.plots[h.pick]
    const end = zone.scene.worldToLocal(helper.landing.getWorldPosition(pos))
    pickup.position.set(from.x, 0.67, from.z).lerp(end, t)
    pickup.position.y += 0.76 * Math.sin(t * PI)
    pickup.rotation.z = t * 1.6
    pickup.scale.setScalar(1.2 - 0.66 * t)
  }
}

async function deposit() {
  purchasing = true
  enableControls(false)
  try {
    const next = neighbour(stage)
    const state = await account.expand({
      plot: next,
      x: player.x,
      z: player.z,
      at: account.frameTime(previous),
    })
    if (!state) return
    roster.syncCoins()
    work?.syncBalance()
    const open = unlocked(state, next)
    particles(landPad.x, 1, landPad.z, open ? 36 : 8)
    if (!open) note(620)
    if (open) {
      track('unlock', next)
      celebrate(
        farms[next],
        next === across(stage) ? 'Cross the bridge' : south(stage) ? 'Walk right →' : '← Walk left',
      )
    } else if (!state.coins) {
      landLatched = true
      toast('Deposit saved · ' + (landCost(next) - state.paid).toLocaleString('en-US') + ' coins left')
    }
  } finally {
    purchasing = false
    enableControls(true)
  }
}
function updateLand(dt) {
  const frontier = route[account.state.frontier]
  const visible = !gameModes.active && account.state.version === 3 && neighbour(frontier) !== undefined
  const anchor = offset(stage, frontier)
  land.base.position.set(landPad.x + anchor.x, visible ? 0 : -60, landPad.z + anchor.z)
  const near = hasPlot() && onLandPad(player)
  land.lock.position.y = near ? -60 : 0.69 + 0.059 * Math.sin(clock * 3)
  land.lock.rotation.y = 0.27 * Math.sin(clock * 2)
  if (!near) {
    depositTime = 0
    landLatched = false
    return
  }
  if (
    walkTarget !== undefined ||
    landLatched ||
    movingZone ||
    settlingHand ||
    penSaving ||
    work?.busy ||
    payout ||
    delivery.some((f) => f.age < 1)
  )
    return
  if (!purchasing) depositTime += dt
  // Allow a quick pass across the pad without spending anything.
  if (depositTime < 0.42) return
  if (!account.state.coins && !purchasing) {
    landLatched = true
    depositTime = 0
    toast('Earn coins to open ' + farms[neighbour(stage)])
    return
  }
  for (const [i, o] of payment.entries()) {
    const u = (depositTime - 0.42) * 1.95 - i * 0.068
    if (u < 0 || u > 1) continue
    o.position.copy(player).lerp(landCenter, u)
    o.position.y += 1.55 * (1 - u) + 0.7 * Math.sin(PI * u)
    o.position.x += 0.88 * Math.sin(PI * u) * (i % 2 ? 1 : -1)
    o.rotation.set(PI * u, 0, u * 6)
  }
  if (depositTime >= 1.18 && !purchasing) {
    depositTime = 0.42
    void deposit()
  }
}

let estateFrame = 0
function updateEstate(dt, frameView) {
  estateFrame++
  const practiceMode = gameModes.active
  const state = account.state
  const view = estateView(stage, focus, viewW, viewH, pitch)
  const { origin } = view
  waterfront.position.set(-origin.x, 0, -origin.z)
  const coast = !practiceMode && view.far < 7 && view.near + 5 * view.rise > -6
  drawWorkshop(
    coast && view.right > 4 && view.left < 18,
    roster.backpack,
    clock,
    stage === 0 ? 1 - T.MathUtils.smoothstep(distance(pads[0]), 0.64, 1.65) : 0,
  )
  if (!practiceMode && stage < 2) updatePads(dt)
  else {
    for (const o of payment) hide(o)
    const charge = producing() && work.payment
    if (charge) animatePayment(pos.set(charge.point.x, 0.21, charge.point.z), charge.hold)
  }
  if (routesAI && !practiceMode) updateDepots(dt)
  updateLand(dt)
  if (truck) updateTruck(dt, coast && view.right > 14)
  time.origin.value.set(practiceMode ? 0 : origin.x, practiceMode ? 0 : origin.z)
  time.frontier.value = practiceMode ? 0 : (state.frontier ?? 0)
  for (const { i, riverBridge } of riverBridges) {
    const delta = offset(stage, i)
    riverBridge.position.set(
      bridgeX + delta.x,
      !practiceMode && unlocked(state, i) ? 0 : -60,
      rowDepth / 2 - origin.z,
    )
  }
  for (const i of route) {
    const visible = !practiceMode && unlocked(state, i) && visibleZone(view, i)
    // Keep an offscreen margin to avoid rebuilding scenery when turning back.
    if (!visible && i !== stage && !practiceMode && !visibleZone(view, i, 3.5)) {
      const old = zones.get(i)
      if (old) {
        old.labels?.root.remove()
        disposeModel(old.scene)
        zones.delete(i)
      }
      continue
    }
    const z = visible ? ensureZone(i) : zones.get(i)
    if (!z) continue
    const delta = offset(stage, i)
    z.scene.position.set(delta.x, 0, delta.z)
    // Under load, stagger neighbouring animation uploads by one frame.
    // Always refresh on entry, including when a previously hidden zone returns.
    const defer = z.scene.visible && i !== stage && budget.level > 0 && (estateFrame + rank(i)) % 2 === 0
    z.scene.visible = visible
    const x = player.x - delta.x,
      depth = player.z - delta.z
    const beyond = Math.max(Math.abs(x) - span / 2, Math.abs(depth) - rowDepth / 2)
    const preview = visible && i !== stage && beyond < 6
    if (!preview && z.labels && !z.labels.root.hidden) z.labels.root.hidden = true
    if (!z.scene.visible) continue
    const s = state.fields[i]
    if (z.sails) z.sails.rotation.z = 0.62 - clock * 0.48
    if (i !== stage) {
      if (z.chapter) {
        z.chapter.update(s, clock, Math.floor(Date.now() / 1000), dt)
        z.chapter.clearFlights?.()
      } else
        for (const [j, p] of z.plots.entries())
          p.model.scale.setScalar(plantScale(s.ready[j] - account.frameTime(previous)))
      for (const c of z.line.customers) z.shoppers[c.id].animate(clock, z.line.pose(c, clock))
      if (preview) {
        z.labels ??= estateLabels(i, account)
        z.labels.draw(
          z,
          clock,
          x,
          depth,
          (point, h) => projectPoint(point, h, delta),
          width / viewW,
          1 - T.MathUtils.smoothstep(beyond, 1, 6),
        )
      }
    }
    if (staff[i]) z.chapter.drawStaff(staff[i], s, clock, bedHeight)
    if (z.helper) {
      drawHand(z, hands[i])
      z.hire.item.position.y = 0.57 + 0.062 * Math.sin(clock * 3 + 1)
      z.hire.item.rotation.y = 0.28 * Math.sin(clock * 2 + 1)
    }
    z.depot?.(routesAI.grain, clock)
    z.sync(frameView, defer)
  }
  if (practiceMode) {
    practice.hire.g.scale.setScalar(0.001)
    practice.helper.base.scale.setScalar(0.001)
    practice.sync(frameView)
  }
}

bake(world, scene)
const sync = bake(actors, scene, true, true)
const syncBag = bake(luggage, personal, true)
// A tap chooses a world position. Dragging anywhere becomes a floating thumbstick.
const stick = $('stick'),
  knob = $('knob'),
  keys = new Set(),
  axis = new T.Vector2()
let press = null,
  target = null
function aim(x, z, next) {
  const goal = { x, z, next }
  target = gameModes.active ? goal : penRoute(player, goal, penObstacles(stage, account.state))
}
function inputEnd() {
  press = null
  axis.set(0, 0)
  stick.removeAttribute('style')
  knob.removeAttribute('style')
}
function onOrder(e) {
  if (room || orderUI.hidden) return false
  const r = orderUI.getBoundingClientRect()
  return (
    e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 8 && e.clientY <= r.bottom + 8
  )
}
canvas.onpointerdown = (e) => {
  if (paused() || press || e.button !== 0) return
  walkTarget = undefined
  work?.cancel()
  unlock()
  const rect = stick.getBoundingClientRect(),
    r = rect.width / 2
  const x = rect.x + r,
    y = rect.y + r
  // The camera follows a running player. Remember the bubble under the finger
  // before it moves over a different station. A drag still switches to the stick.
  const order = onOrder(e)
  const onPad =
    !room && !order && Math.hypot(x - e.clientX, y - e.clientY) < r && !(producing() && work.labelHit(e))
  press = {
    id: e.pointerId,
    order,
    x: onPad ? x : e.clientX,
    y: onPad ? y : e.clientY,
    pad: onPad,
    r,
  }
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
  if (!press.pad && room) {
    room.tap(e)
    inputEnd()
    return
  }
  if (!press.pad) {
    if (press.order) {
      aim(sale.x, sale.z)
      inputEnd()
      return
    }
    let x = focus.x + (e.clientX / width - 0.5) * viewW,
      z = focus.z + ((e.clientY / height - 0.5) * viewH) / foreshorten
    if (producing() && work.labelHit(e)) {
      work.tap(x, z, false, e)
      inputEnd()
      return
    }
    if (inPen()) {
      for (const [id, point] of [
        ['trough-label', feeder],
        ['basket-label', basket],
      ]) {
        if ($(id).hidden) continue
        const r = $(id).getBoundingClientRect()
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
          work.penTap(point.x, point.z, false)
          inputEnd()
          return
        }
      }
    }
    if (saved && !gameModes.active && (depotUI?.hit(e, x, z) || aimSign(e, x, z))) {
      inputEnd()
      return
    }
    const atMarket =
      Math.hypot(x - counter.x, z - counter.z + 1.62) < 2.06 ||
      shoppers.some(({ base }) => Math.hypot(x - base.position.x, z - base.position.z + 1.47) < 1.29) ||
      Math.hypot(x - sale.x, z - sale.z) < 1.12
    if (producing() && work.tap(x, z, atMarket, e)) {
      inputEnd()
      return
    }
    if (atMarket) {
      x = sale.x
      z = sale.z
    } else if (!producing() && Math.hypot(x - bed.x, z - bed.z + 1) < 3.28) {
      const closest = plots
        .filter((p, i) => p.ready <= cropTime())
        .sort((a, b) => Math.hypot(a.x - x, a.z - z - 1) - Math.hypot(b.x - x, b.z - z - 1))[0]
      if (closest) {
        x = closest.x
        z = closest.z
      }
    }
    aim(x, z)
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
  walkTarget = undefined
  work?.cancel()
  target = null
  keys.add(e.code)
  if (!e.repeat) unlock()
}
window.onkeyup = (e) => keys.delete(e.code)
function stopMovement() {
  walkTarget = undefined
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
restorePlots()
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
function upgradeNotice(title, detail, kind = 'confirmed') {
  const box = $('toast')
  if (!title) {
    if (box.classList.contains('preview')) box.className = ''
    return
  }
  const line = document.createElement('strong')
  line.textContent = (kind === 'confirmed' ? '✓ ' : '') + title
  box.replaceChildren(line, document.createTextNode(detail))
  box.className = 'visible improvement ' + kind
  toastEnd = clock + (kind === 'preview' ? 2.4 : 3)
}
function toast(msg, duration = 1.65) {
  if (gameModes.paused || $('toast').classList.contains('improvement')) return
  $('toast').textContent = msg
  $('toast').className = 'visible'
  toastEnd = clock + duration
}
function distance(obj) {
  return Math.hypot(player.x - obj.x, player.z - obj.z)
}
function localXZ(obj, point = player) {
  const x = point.x - obj.x,
    z = point.z - obj.z
  const c = Math.cos(obj.angle),
    s = Math.sin(obj.angle)
  return [x * c - z * s, x * s + z * c]
}
function bedHeight(point) {
  if (chapter && ![3, 7, 8].includes(stage)) return 0
  const [px, pz] = localXZ(bed, point)
  return 0.543 * squash((2.61 - Math.abs(px)) * 2.4) * squash((2.23 - Math.abs(pz)) * 2.4)
}
function outdoorBounds(oldX, oldZ, dt) {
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
  const d = distance(customerSpot)
  if (d < 1.01 && d > 0.001) {
    player.x = customerSpot.x + ((player.x - customerSpot.x) * 1.01) / d
    player.z = customerSpot.z + ((player.z - customerSpot.z) * 1.01) / d
  }
  if (saved && !gameModes.active) {
    const fences = penObstacles(stage, account.state)
    resolveFences(player, fences)
    const vertical = unlocked(account.state, across(stage))
    bridgeBounds(player, oldZ, stage, vertical)
    farmBounds(
      player,
      oldX,
      stage,
      unlocked(account.state, adjacent(stage, 0)),
      unlocked(account.state, adjacent(stage, 1)),
      vertical,
    )
    if (stage === 0) {
      workshopBounds(player, oldX, !!truck)
      if (oldX < bridge.x && onIsland(player)) toast('Gear Workshop')
    }
    const workers = stage === 8 && routesAI ? routesAI.grain : stage < 2 ? [hands[stage]] : staff[stage]
    if (workers?.length) resolveWorkers(player, workers, fences, { x: oldX, z: oldZ }, dt * speedLimit)
    if (
      (Math.abs(player.z) > rowDepth / 2 || player.x < -span / 2 || (stage > 0 && player.x > span / 2)) &&
      !payout &&
      !work?.busy &&
      !purchasing &&
      !delivery.some((f) => f.age < 1)
    ) {
      void travelTo(Math.abs(player.z) > rowDepth / 2 ? across(stage) : adjacent(stage, player.x > 0), true)
    }
  } else {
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
  }
  const door = entrances.get(stage)
  if (door && saved && !gameModes.active) {
    if (stage === 0) {
      const edge = door.x - 0.42
      if (player.x < edge && Math.abs(player.z - door.z + 0.87) < 1.76) {
        if (oldX >= edge) player.x = edge
        else player.z = door.z - 0.87 + Math.sign(oldZ - door.z + 0.87) * 1.76
      }
    } else if (player.z < door.z - 0.42 && Math.abs(player.x - door.x) < 1.84) {
      if (oldX <= door.x - 1.84) player.x = door.x - 1.84
      else player.z = door.z - 0.42
    }
  }
}
function walk(dt, player) {
  const hero = roster.current
  direction.copy(axis)
  if (target) direction.set(target.x - player.x, target.z - player.z).multiplyScalar(5)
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
  if (room) keepInRoom(player, oldX, oldZ)
  else outdoorBounds(oldX, oldZ, dt)
  const lift = room
    ? 0.18
    : atWorkshop()
      ? 0.19 + 0.31 * squash((1.22 - distance(pads[0])) * 3)
      : saved && hasPlot() && onLandPad(player)
        ? 0.26
        : bedHeight(player)
  player.y += (lift - player.y) * (1 - Math.exp(-dt * 18))
  travel
    .set(player.x - oldX, player.z - oldZ)
    .multiplyScalar(1 / (dt * speedLimit))
    .clampLength(0, 1)
  const moving = travel.length() * speedLimit
  // A reversal passes through zero speed. Only drop a blocked target if
  // a meaningful attempted step was actually stopped by a collision.
  const blocked = moving < 0.05 && velocity.lengthSq() > 0.01 && velocity.dot(direction) > 0
  if (
    target &&
    (Math.hypot(player.x - target.x, player.z - target.z) < (target.next ? 0.2 : 0.06) || blocked)
  )
    target = target.next ?? null
  if (!target && !movingZone) walkTarget = undefined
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
  if (hero.feet && speed > 0.33 && Math.floor(phase / PI + 0.5) !== previousStep && rewardJump < 0.1) {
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
  clock = round.clock
  inventory = round.inventory
  flights = round.flights
  player.copy(round.player)
  plots.forEach((p, i) => {
    p.ready = round.ready[i]
  })
  nextSale = round.nextSale
  nextHarvest = round.nextHarvest
  hold = 1
  latched = pads.findIndex((p) => distance(p) < 0.75)
  payout = 0
  shownOrder = -1
  velocity.set(0, 0)
  speed = 0
  face = round.face
  updateStack = carrotStack(bagOrder.length)
  for (const f of [...delivery, ...coinFx, ...dust]) {
    f.age = 1
    hide(f.model ?? f.o)
  }
  updateLevel()
  refreshBag()
  $('total').textContent = round.coins
  $('toast').className = ''
  $('gear').disabled = $('wallet').disabled = $('mode-button').disabled = false
}
const gameModes = modes({
  account,
  roster,
  stopMovement,
  travelTo,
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
    if (saved) {
      if (!practice) {
        practice = district(0)
        scene.add(practice.scene)
      }
      selectZone(practice)
      practice.scene.visible = true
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
    if (saved) {
      practice.scene.visible = false
      selectZone(ensureZone(stage))
    }
    swapRound(adventureState)
    adventureState = null
  },
})
// Saved crops use the same timestamps as submitted actions, even after a pause.
function cropTime() {
  return saved && !gameModes.active ? account.frameTime(previous) : clock * 1000
}
function plantScale(remaining) {
  // Show small shoots before the final pop. Full size always means harvestable.
  return 1.225 * Math.max(0.001, 0.36 * squash(1 - remaining / 12000) + 0.64 * squash(1 - remaining / 850))
}
function harvest() {
  const now = cropTime()
  for (const [i, p] of plots.entries()) {
    p.model.scale.setScalar(plantScale(p.ready - now))
    p.model.rotation.z = 0.14 * Math.cos(i) + 0.053 * Math.sin(i + clock * 2)
    if (
      p.ready > now ||
      clock < nextHarvest ||
      distance(p) > harvestRadius ||
      inventory >= capacity ||
      purchasing
    )
      continue
    if (!gameModes.active) account.record('pick', player, previous, i)
    nextHarvest = clock + harvestDelay
    p.ready = now + gardenDelayMs(line.potatoes, !gameModes.active && onShift(account.state, 0))
    p.model.scale.setScalar(0.001)
    flights.set(rootIndex(inventory + 1), { at: clock, from: p.model.position.clone() })
    inventory++
    roster.current.collect?.(clock)
    sound('pick', inventory)
    if (!gameModes.active) track('harvest')
    particles(p.x, 0.8, p.z, 4)
  }
}
function updateLevel() {
  const sales =
    !saved || gameModes.active
      ? line.sales
      : account.state.fields.reduce((sum, s, i) => sum + (i === stage ? line.sales : s.sales), 0)
  level = levelFor(sales)
  capacity = saved && !gameModes.active ? bagCapacity(account.state.fields[0]) : capacityFor(line.sales)
  $('level').textContent = level
  $('progress').style.width = ((sales % 3) * 33.33 || 12) + '%'
}
updateLevel()
// The last two starter carrots fly to the backpack on first arrival.
if (!saved || (account.local && saved.rev === 0 && stage === 0 && inventory === 4)) {
  inventory = 2
  for (let i = 0; i < 2; i++) {
    const p = plots[plots.length - 5 - i]
    if (!saved) p.ready = gardenDelayMs(false, false)
    flights.set(inventory++, { at: 0.17 + i * 0.26, from: p.model.position.clone(), duration: 1.04 })
  }
}
const pos = new T.Vector3()
// The tutorial and Weekly Harvest carry their own carrots.
function carried(n) {
  if (saved && !gameModes.active) return backpackContents(account.state.fields, stage, n)
  return bagOrder.map((_, id) => (id === 1 ? n : 0))
}
function rootIndex(n) {
  return cargoLayout(carried(n)).lastIndexOf(hills && !gameModes.active ? potatoes : 1)
}
function refreshBag() {
  const counts = carried(inventory)
  const info = $('bag-count')
  const adventure = saved && !gameModes.active
  const frontier = adventure ? account.state.frontier : -1
  if (frontier !== shownFrontier || capacity !== shownLimit || counts.some((n, id) => contents[id] !== n)) {
    shownLimit = capacity
    shownFrontier = frontier
    contents = counts
    items = cargoLayout(counts)
    info.hidden = !adventure
    if (adventure) showBag(info, counts, capacity, frontier)
  }
}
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
  refreshBag()
  // Compact a mixed load as a unit, preserving sway and pickup targets.
  const scale = Math.min(1, 8 / Math.max(1, items.length))
  if (scale < 1) {
    const anchor = links[0].position
    for (let i = 1; i < items.length; i++) {
      const p = links[i].position
      p.x = anchor.x + (p.x - anchor.x) * scale
      p.y = anchor.y + (p.y - anchor.y) * scale
      p.z = anchor.z + (p.z - anchor.z) * scale
    }
  }
  if (cargo) cargo.draw(items, contents, links, scale)
  if (!room && inPen())
    chapter.updateFlights(links[0].position, links[items.lastIndexOf(stage === 3 ? grass : 0)]?.position)
  for (const [i, o] of load.entries()) {
    arc(i, null)
    if (items[i] !== 1 && items[i] !== potatoes) {
      flights.delete(i)
      hide(o)
      continue
    }
    const link = links[i]
    showCrop(o, items[i] === potatoes)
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
    o.scale.setScalar(1.384 * scale)
  }
}
function inPen() {
  return producing() && (stage === 2 || stage === 3)
}
function updateCustomers() {
  const pen = inPen()
  for (const customer of line.customers) {
    const pose = line.pose(customer, clock)
    shoppers[customer.id].animate(clock, pose)
  }
  if (pen) {
    const due = stage === 2 ? eggLabel(line, clock) : eggOrder(account.state) + 1 - account.state.delivered[0]
    if (due !== shownOrder) {
      shownOrder = due
      $('need').textContent = due
      orderUI.setAttribute(
        'aria-label',
        due === '✓' ? 'Order complete' : due + (stage === 3 ? ' wool' : due === 1 ? ' egg' : ' eggs'),
      )
      pop(orderUI)
    }
    return
  }
  if (producing()) {
    const s = account.state
    const order = stallOrder(stage, s, line, clock, stage === 9 && distance(sale) <= saleRadius)
    if (order !== shownOrder) {
      shownOrder = order
      $('need').textContent = order
      orderUI.setAttribute('aria-label', order.replace(icons[4], 'Flour ×'))
      pop(orderUI)
    }
    return
  }
  const remaining = line.bubble(clock) === line.front() ? line.remaining : 0
  if (remaining === shownOrder) return
  shownOrder = remaining
  $('need').textContent = remaining || '✓'
  orderUI.classList.toggle('potatoes', line.potatoes)
  orderUI.setAttribute('aria-label', copy.order(remaining, line.potatoes))
  pop(orderUI)
}
function trade(hand) {
  if (movingZone || settlingHand || purchasing || payout || clock < nextSale) return
  if (!hand && (walkTarget !== undefined || distance(sale) > saleRadius || !inventory || flights.size)) return
  const item = delivery.find((v) => v.age >= 1)
  if (!item || !line.send(clock)) return
  if (!gameModes.active) {
    if (hand) account.record('hand', hand, previous, 20, stage)
    else account.record('give', player, previous)
    $('mode-button').disabled = true
  }
  nextSale = clock + throwDelay
  showCrop(item.model, line.potatoes)
  item.batch = null
  item.age = 0
  item.byHand = !!hand
  if (hand) {
    zones.get(stage).helper.landing.getWorldPosition(item.from)
    item.rotation.set(0, 0, 0)
    handAction(hand, 20)
    return
  }
  const top = load[rootIndex(inventory)]
  item.from.copy(top.position)
  item.rotation.copy(top.rotation)
  hide(top)
  inventory--
}
function deliverCarrots(count, byHand, complete) {
  const top = items.lastIndexOf(1)
  for (const [i, batch] of line.confirmedBatch(clock, count, complete).entries()) {
    const f = delivery[i]
    f.batch = batch
    f.age = 0
    showCrop(f.model, false)
    if (byHand) {
      chapter.helperLanding.getWorldPosition(f.from)
      f.rotation.set(0, 0, 0)
    } else if (top < 0) {
      roster.current.rack.getWorldPosition(f.from)
      f.rotation.set(0, 0, -PI * 0.5)
    } else {
      // A compact mixed stack can have fewer visible layers than carrots.
      const source = load[Math.max(0, top - i)]
      f.from.copy(source.position)
      f.rotation.copy(source.rotation)
    }
  }
}
let helperReward = false
async function receive(byHand) {
  note(600 + (line.front().received + 1) * 80)
  const reward = line.land(clock)
  if (!reward) {
    if (!delivery.some((f) => f.age < 1)) $('mode-button').disabled = false
    return
  }
  if (gameModes.active) {
    toast(gameModes.sold(line.sales))
    updateLevel()
    note(987, 0.11)
    particles(customerSpot.x, 1.18, customerSpot.z, 11)
    return
  }
  helperReward = byHand
  if (byHand && hands[stage]) hands[stage].canSupply = true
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
  sound('sale')
  track('sale')
  particles(customerSpot.x, 1.18, customerSpot.z, 11)
}
function effects(dt) {
  for (const f of delivery) {
    if (f.age >= 1) continue
    f.age = f.batch
      ? squash((clock - f.batch.start) / throwDuration)
      : Math.min(1, f.age + dt / throwDuration)
    const o = f.model
    const buyer = f.batch?.customer ?? line.front()
    const target = shoppers[buyer.id].landing.getWorldPosition(pos)
    o.position.copy(f.from).lerp(target, f.age)
    if (f.batch) o.position.x += 0.68 * Math.sin(PI * f.age)
    o.position.y += 1.22 * Math.sin(PI * f.age)
    o.rotation.copy(f.rotation)
    o.rotation.z += f.age * 2
    o.scale.setScalar(1.384 - 0.744 * f.age)
    if (f.age >= 1) {
      hide(o)
      if (f.batch) {
        buyer.received++
        note(600 + buyer.received * 80)
        particles(target.x, target.y, target.z, 3)
      } else receive(f.byHand)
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
        const beforeLevel = level
        updateLevel()
        if (level > beforeLevel) {
          pop($('level').parentElement)
          toast(!saved && level <= 4 ? copy.capacity(capacity, line.hills) : copy.level(level))
        } else if (helperReward) toast('Farmhand +' + payout + ' coins')
        else if (line.sales === 1 && !account.offline && !account.wallet) {
          void account.finishTrial()
        } else if (account.demo && stage === 0 && line.sales === 1) {
          pop($('map-button'))
          toast('Tap the map to explore the farm', 3.5)
        } else
          toast(
            line.hills
              ? copy.coins(payout)
              : line.sales === 1
                ? copy.harvest(line.remaining)
                : copy.coins(payout),
          )
        if (stage === 0 && line.sales === 2) {
          firstVisits.delete(0)
          guideUntil = clock + 9
        }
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
function enterWarehouse() {
  track('warehouse')
  guide()
  stopMovement()
  velocity.set(0, 0)
  flights.clear()
  updateStack = carrotStack(bagOrder.length)
  room = openRoom(account.state, (goal) => {
    stopMovement()
    target = roomTarget(room.player, goal)
  })
  renderRoom = softLight(renderer, room.camera)
  room.scene.add(roster.current.graphics, personal)
  room.project(account.state, 0)
  document.body.classList.add('indoors')
  note(650)
}
function leaveWarehouse() {
  stopMovement()
  velocity.set(0, 0)
  scene.add(roster.current.graphics, personal)
  room.close()
  room = null
  renderRoom.dispose()
  renderRoom = null
  document.body.classList.remove('indoors')
  for (const o of payment) hide(o)
  updateStack = carrotStack(bagOrder.length)
  work?.syncBalance()
  toast(farms[stage])
}
async function warehouseVisit(p) {
  purchasing = true
  try {
    const next = await account.supply({
      zone: stage,
      op: p.op,
      id: p.id,
      x: player.x,
      z: player.z,
      inside: { x: room.player.x, z: room.player.z },
      at: account.frameTime(previous),
    })
    if (next) {
      if (stage < 2) inventory = next.inventory
      roster.syncCoins()
      work?.syncBalance()
      if (p.op === 19) {
        sound('build')
        track('upgrade')
      } else note(720)
    }
    return next
  } finally {
    purchasing = false
  }
}
function indoorFrame(dt) {
  walk(dt, room.player)
  stack(dt)
  for (const o of payment) hide(o)
  room.tick(
    account.state,
    dt,
    !target && canSupply(),
    (p, hold) => animatePayment(pos.set(p.x, 0.3, p.z), hold, room.player),
    warehouseVisit,
    leaveWarehouse,
  )
  if (!room) return
  updateHands(dt)
  updatePenHands(dt)
  routesAI.tick(account.state, dt, clock, null, sendSupply)
  effects(dt)
  roster.current.sync()
  syncBag()
  room.project(account.state, dt)
  renderRoom(room.scene)
}
let guideUntil = 8
const firstVisits = new Set()
const cropCue = $('crop-cue')
function coach() {
  const available =
    preferences.hints &&
    !gameModes.active &&
    !atWorkshop() &&
    !payout &&
    !purchasing &&
    clock >= toastEnd &&
    !target &&
    !press &&
    $('opening').hidden
  const beginner = available && stage === 0 && line.sales < 2 && !delivery.some((f) => f.age < 1)
  let nearest
  if (beginner && inventory < line.remaining) {
    const now = cropTime()
    let best = Infinity
    for (const plot of plots) {
      if (plot.ready > now) continue
      // Prefer a ripe carrot the player can actually tap, away from the HUD.
      const screen = pos.set(plot.x, 0.96, plot.z).project(camera)
      const x = ((screen.x + 1) * width) / 2
      const y = ((1 - screen.y) * height) / 2
      if (x < 26 || x > width - 26 || y < 30 || y > height - 28) continue
      const clear = x > Math.min(96, width * 0.22) && y > Math.min(176, height * 0.2)
      const d = distance(plot) + (clear ? 0 : 30)
      if (d < best) {
        nearest = plot
        best = d
      }
    }
  }
  if (nearest) {
    const p = pos.set(nearest.x, 0.96, nearest.z).project(camera)
    cropCue.style.left = ((1 + p.x) * width) / 2 + 'px'
    cropCue.style.top = ((1 - p.y) * height) / 2 + 'px'
  }
  if (cropCue.hidden !== !nearest) cropCue.hidden = !nearest
  if (!available) return guide()
  if (beginner) {
    const missing = line.remaining - inventory
    if (missing > 0)
      return guide(
        'Collect ' + missing + ' more carrot' + (missing === 1 ? '' : 's'),
        'Tap a ripe crop or drag to walk over it',
      )
    if (line.remaining > 0)
      return guide('Deliver your carrots', 'Tap the rabbit’s order to walk to the stall', true)
  }
  if (!saved || clock > guideUntil || firstVisits.has(stage)) return guide()
  if (stage !== 0 || line.sales >= 2) {
    guide(
      farms[stage],
      stage === 0
        ? 'Stand on a priced pad to pay. Step off to cancel.'
        : hints[stage].split('. ')[0].replace(/\.$/, '') + '.',
    )
  } else guide()
}
function frame(now) {
  const elapsed = (now - previous) / 1000
  const dt = Math.max(0.001, Math.min(elapsed, 0.066))
  previous = now
  gameModes.tick()
  if (truck) {
    $('truck-button').disabled = $('mode-button').disabled || !!work?.busy || settlingHand || !!payout
    $('map-button').disabled = $('truck-button').disabled
    truck.tick()
  }
  if (paused()) {
    requestAnimationFrame(frame)
    return
  }
  clock += dt
  time.value = clock
  if (budget.sample(elapsed) !== undefined) applyQuality()
  if (room) {
    indoorFrame(dt)
    requestAnimationFrame(frame)
    return
  }
  walk(dt, player)
  if (producing()) {
    work.tick(settlingHand || purchasing || penSaving, dt, walkTarget !== undefined)
    chapter.update(account.state, clock, Math.floor(Date.now() / 1000), dt, player)
  } else harvest()
  stack(dt)
  if (!producing()) trade()
  if (saved) {
    updateHands(dt)
    updatePenHands(dt)
  }
  effects(dt)
  updateCustomers()
  updateCamera(dt)
  const frameView = fieldView(focus, viewW, viewH, pitch, budget.level)
  if (saved) updateEstate(dt, frameView)
  if (room) {
    requestAnimationFrame(frame)
    return
  }
  syncBag()
  roster.current.sync()
  sync(frameView)
  coach()
  if (clock > guideUntil && !firstVisits.has(stage)) firstVisits.add(stage)
  render(scene)
  requestAnimationFrame(frame)
}
function mountWork() {
  document.body.classList.toggle('orchard', stage === 7 && !!chapter)
  document.body.classList.remove('producing', 'pen', 'coop', 'pasture')
  $('work').hidden = $('trough-label').hidden = $('basket-label').hidden = true
  $('site-tags').replaceChildren()
  $('pen-rate').hidden = true
  if ($('toast').classList.contains('improvement')) $('toast').className = ''
  work = null
  if (!chapter) return
  orderUI.classList.remove('potatoes')
  if (stage === 3) line.front().received = saved.delivered[0]
  if (stage === 5) line.front().received = saved.delivered[2]
  work = production({
    account,
    player,
    stopAtOven() {
      stopMovement()
      velocity.set(0, 0)
    },
    counterReady: () =>
      (stage !== 2 && stage !== 5 && stage !== 9) ||
      (clock - line.completedAt >= queueDelay && !chapter.eggSales?.busy && !delivery.some((f) => f.age < 1)),
    upgradeNotice,
    destination: () => target,
    walk(x, z) {
      unlock()
      aim(x, z)
    },
    changed(old, state, job) {
      chapter.changed(old, state, job)
      if (job.zone === undefined && state.stock.some((n, i) => n > old.stock[i]))
        roster.current.collect?.(clock)
      if (stage === 2 && (job.op === 7 || job.op === 17)) {
        const source = job.op === 7 ? (j) => cargo.eggAt(j) ?? roster.current.rack : undefined
        chapter.eggSales.send(clock, line, shoppers, old, state, source)
      }
      if (stage === 3) {
        line.front().received = state.sales > old.sales ? eggOrder(old) + 1 : state.delivered[0]
      }
      const reward = state.coins - old.coins
      const carrots = deliveredCarrots(stage, old, state)
      if (carrots) deliverCarrots(carrots, job.op === 27, state.sales > old.sales)
      if (job.op === 8) roster.syncCoins()
      if (state.sales > old.sales) {
        if (!carrots && stage !== 9 && line.sales < state.sales) line.advance(clock)
        updateLevel()
        pop($('cash'))
      }
      $('total').textContent = state.coins
      if (job.zone === undefined || reward > 0) {
        particles(job.x ?? player.x, 1, job.z ?? player.z, 12)
        if (reward > 0) {
          sound('sale')
          track('sale')
        } else if (job.op !== 8) {
          if (state.stock.some((n, i) => n > old.stock[i])) {
            sound('pick')
            track('harvest')
          } else note(650)
        }
      }
      const milestone = gameModes.updated()
      if (job.op === 8) {
        const [title, detail] = improvement(stage, job.arg, old)
        upgradeNotice(title + (milestone ? '  ★ +250 XP' : ''), detail)
        sound('build')
        track(isHire(stage, job.arg) ? 'hire' : 'upgrade')
        pop($('cash'))
      } else if (milestone) toast(milestone)
      else if (reward > 0)
        toast((state.active === 9 && state.extra > old.extra ? 'Special! ' : '') + copy.coins(reward))
      else if (job.op === 7)
        toast(stage === 2 ? 'Eggs delivered' : stage === 3 ? 'Wool delivered' : 'Basket updated')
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
mountWork()
frame(previous)
account.init?.(roster, stopMovement, () => {
  if (stage >= 2 || gameModes.active || purchasing || onShift(account.state, 0)) return
  if (latched === 1) hold = 0
  if (atWorkshop()) return leaveWorkshop(pads[1])
  aim(pads[1].x, pads[1].z)
})
