import './warehouse.css'
import * as T from 'three'
import { warehouseRoom } from './warehouse-art.js'
import { warehouseState, hallPads, hallExit, modes, rules } from './warehouse.js'
import { labels, icons, farms } from './chapter.js'
import { unlocked } from './estate.js'
import { capacity, backpackContents } from './backpack.js'

const names = [...labels, 'Potatoes', 'Grass']
const symbols = [...icons, '🥔', '🌿']
const clamp = T.MathUtils.clamp
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const rows = hallPads.filter((p) => p.op === 17)
const aisle = 1.25

export function roomTarget(player, goal) {
  if (Math.abs(player.z - goal.z) < 0.6) return goal
  const corner = { x: 0, z: goal.z, next: goal }
  return Math.abs(player.x) > 0.6 ? { x: 0, z: player.z, next: corner } : corner
}
export function keepInRoom(player, oldX, oldZ) {
  player.x = clamp(player.x, -5.24, 5.24)
  player.z = clamp(player.z, -32.32, 8.35)
  if (Math.abs(player.x) <= aisle) return
  for (const p of rows) {
    const z = p.z - 2.37
    if (Math.abs(player.z - z) >= 1.18) continue
    if (Math.abs(oldX) <= aisle) player.x = Math.sign(player.x) * aisle
    else player.z = z + (oldZ < z ? -1.18 : 1.18)
  }
  if (player.z > 6.48) {
    if (oldZ <= 6.48) player.z = 6.48
    else player.x = Math.sign(player.x) * aisle
  }
}
export function openRoom(state, walk) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x482432)
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 95)
  const pitch = 0.89
  const sun = new T.DirectionalLight(0xfff0da, 2.1)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 44 })
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.025
  scene.add(sun, sun.target, new T.HemisphereLight(0xfffaff, 0xffdebc, 1.96))
  const fill = warehouseRoom(scene, (i) => unlocked(state, i))
  const player = new T.Vector3(0, 0, 2.25)
  const ui = document.createElement('div')
  ui.id = 'warehouse'
  ui.innerHTML = `<header><div><strong>Warehouse</strong><span></span></div><div class="rule"><strong></strong><span></span></div><button>Exit ↓</button></header><aside role="status"></aside>`
  document.body.append(ui)
  const header = ui.querySelector('header')
  const exit = ui.querySelector('button')
  exit.onclick = () => walk(hallExit)
  const status = ui.querySelector('aside')
  let until = 0
  function message(text) {
    status.textContent = text
    until = performance.now() + 2150
  }
  function tag(className, p, h) {
    const el = document.createElement('div')
    el.className = className
    ui.append(el)
    return { el, p, h }
  }
  const doors = tag('hall-exit', hallExit, 0.2)
  doors.el.textContent = '↓ Back to ' + farms[state.active]
  const pads = hallPads.map((p) => {
    const locked = p.zone !== undefined && !unlocked(state, p.zone)
    const t = tag(
      'hall-pad pad-' + p.op + (locked ? ' locked' : ''),
      { ...p, z: p.z + (p.op < 19 ? 0.31 : 0.48) },
      0.23,
    )
    t.el.dataset.pad = p.op + '-' + p.id
    t.goal = p
    t.locked = locked
    if (p.op < 19) {
      t.el.textContent = p.op === 17 ? '↓ Store' : '↑ Take'
      t.el.setAttribute('aria-label', (p.op === 17 ? 'Store ' : 'Take ') + names[p.id])
    }
    return t
  })
  const bins = rows.map((p) => {
    const t = tag('hall-bin', { x: p.x + 1.05, z: p.z - 1.37 }, 0.38)
    t.el.dataset.shelf = p.id
    t.el.innerHTML = '<strong></strong><span></span>'
    t.el.classList.toggle('locked', !unlocked(state, p.zone))
    return { ...t, id: p.id, zone: p.zone }
  })
  const targets = [...pads, doors, ...bins]
  let w,
    bag,
    rev = -1,
    focus = 1,
    width,
    height,
    active,
    hold = 0
  function refresh(s) {
    if (rev === s.rev) return
    rev = s.rev
    w = warehouseState(s.fields)
    bag = backpackContents(s.fields, s.active)
    ui.querySelector('header span').textContent = s.coins.toLocaleString('en-US')
    ui.querySelector('.rule strong').textContent = 'Couriers · ' + modes[w.policy]
    ui.querySelector('.rule span').textContent = rules[w.policy]
    for (const { el, id, zone } of bins) {
      const open = unlocked(s, zone)
      el.firstChild.textContent =
        symbols[id] + ' ' + names[id] + (open ? '  ' + w.stock[id] + '/' + w.limit : '')
      const detail = w.delivered[id] ? ' · ' + w.delivered[id] + ' at farms' : ''
      const policy = w.policy === 3 ? ' · ' + modes[s.fields[zone].depot.policy] : ''
      el.lastChild.textContent = open
        ? '🎒 ' + bag[id] + '/' + capacity(s) + detail + policy
        : '🔒 ' + farms[zone]
    }
    for (const { goal, el } of pads) {
      const { id, op } = goal
      if (op === 17) el.classList.toggle('unavailable', !bag[id] || w.stock[id] >= w.limit)
      if (op === 18) {
        const recall = !w.stock[id] && w.delivered[id] > 0
        el.textContent = recall ? '↑ Recall' : '↑ Take'
        el.setAttribute('aria-label', (recall ? 'Recall from farms · ' : 'Take ') + names[id])
        el.classList.toggle('unavailable', (!w.stock[id] && !recall) || bag[id] >= capacity(s))
      }
    }
    pads.at(-2).el.textContent = w.cost
      ? 'Expand to ' + w.next + ' each\n' + w.cost + ' coins'
      : 'Max · ' + w.limit + ' each'
    pads.at(-1).el.textContent = 'Change rule\n→ ' + modes[w.policy === 3 ? 2 : (w.policy + 1) % 3]
    fill(w.stock, w.limit)
  }
  refresh(state)
  function project(s, dt) {
    refresh(s)
    status.hidden = performance.now() > until
    height = Math.max(12.1, (12.35 * innerHeight) / innerWidth)
    width = (height * innerWidth) / innerHeight
    const px = innerHeight / height
    ui.style.setProperty('--unit', px + 'px')
    const extent = height / (2 * Math.sin(pitch))
    const offset = Math.min(extent - 2, 1.15)
    // Keep the farthest row below the fixed header in portrait.
    const north = -35.5 + extent - Math.max(0, 0.24 * extent - 0.8)
    const goal = clamp(player.z - offset, north, Math.max(9.36 - extent, -9.6))
    focus += (goal - focus) * (dt ? 1 - Math.exp(-dt * 7) : 1)
    Object.assign(camera, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 })
    camera.rotation.x = -pitch
    camera.position.set(0, Math.sin(pitch) * 34, focus + Math.cos(pitch) * 34)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    sun.target.position.z = focus
    sun.position.set(-5, 12, focus + 4)
    const banner = header.getBoundingClientRect().bottom
    for (const { p, el, h, goal: pad } of targets) {
      const y = innerHeight / 2 + ((p.z - focus) * Math.sin(pitch) - h * Math.cos(pitch)) * px
      // A transfer button without its shelf label is ambiguous at the top edge.
      const cutoff = pad?.op < 19 ? banner + px * 1.72 : banner
      el.hidden = y < cutoff || y > innerHeight + 21
      if (!el.hidden)
        el.style.transform =
          'translate(-50%,-50%) translate(' + (innerWidth / 2 + p.x * px) + 'px,' + y + 'px)'
    }
  }
  function tap(e) {
    for (const t of targets) {
      if (t.el.hidden) continue
      const r = t.el.getBoundingClientRect()
      if (
        e.clientX >= r.left - 3 &&
        e.clientX <= r.right + 3 &&
        e.clientY >= r.top - 5 &&
        e.clientY <= r.bottom + 5
      ) {
        if (t === doors) walk(hallExit)
        else if (t.goal) walk(t.goal)
        else walk({ x: 0, z: t.p.z + 1.37 })
        return
      }
    }
    const x = (e.clientX / innerWidth - 0.5) * width
    const z = focus + ((e.clientY / innerHeight - 0.5) * height) / Math.sin(pitch)
    const p = hallPads.find((q) => Math.abs(x - q.x) < (q.op < 19 ? 1.03 : 1.94) && Math.abs(z - q.z) < 0.92)
    if (p && pads.find((t) => t.goal === p).el.hidden) walk({ x: 0, z: p.z })
    else walk(p ?? { x, z })
  }
  function tick(s, dt, ready, pay, submit, leave) {
    refresh(s)
    if (distance(player, hallExit) < 0.8 && ready) return leave()
    const hit = pads.find((t) => distance(player, t.goal) < 0.69)
    if (hit !== active) {
      active?.el.classList.remove('holding')
      active = hit
      hold = 0
    }
    if (!hit || hold >= 1 || !ready) return
    const { id, op, zone } = hit.goal
    const recall = op === 18 && !w.stock[id] && w.delivered[id] > 0
    const cost = op === 19 ? w.cost : 0
    let error
    if (hit.locked) error = 'Unlock ' + farms[zone]
    else if (op === 17 && !bag[id]) error = 'No ' + names[id].toLowerCase() + ' in your bag'
    else if (op === 17 && w.stock[id] >= w.limit) error = 'This shelf is full'
    else if (op === 18 && !w.stock[id] && !recall) error = 'This shelf is empty'
    else if (op === 18 && bag[id] >= capacity(s)) error = 'Bag full for ' + names[id].toLowerCase()
    else if (op === 19 && !cost) error = 'All shelves at maximum capacity'
    else if (cost > s.coins) error = 'Need ' + (cost - s.coins) + ' more coins'
    if (error) {
      hold = 1
      message(error)
      return
    }
    hold = Math.min(1, hold + dt / (cost ? 1.26 : op === 20 ? 0.85 : 0.44))
    hit.el.classList.add('holding')
    hit.el.style.setProperty('--hold', hold * 100 + '%')
    if (cost) pay(hit.goal, hold)
    if (hold === 1) {
      hit.el.classList.remove('holding')
      const before = bag[id]
      submit(recall ? { ...hit.goal, op: 21 } : hit.goal).then((next) => {
        if (!next) return
        refresh(next)
        const n = Math.abs(bag[id] - before)
        message(
          op === 20
            ? rules[w.policy]
            : op === 19
              ? 'All shelves expanded to ' + w.limit
              : (op === 17 ? 'Stored ' : recall ? 'Recalled from farms · ' : 'Took ') +
                n +
                ' ' +
                names[id].toLowerCase(),
        )
      })
    }
  }
  function close() {
    ui.remove()
    scene.traverse((o) => {
      if (o.isInstancedMesh) {
        o.dispose()
        o.material.dispose()
      }
    })
    sun.shadow.dispose()
  }
  return { scene, player, camera, tick, project, tap, close }
}
