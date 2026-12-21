import './farm-map.css'
import { entrances } from './warehouse.js'
import { farms } from './chapter.js'
import { unlocked, rank } from './estate.js'
import { bounds, places, location } from './map-layout.js'
import { mapStamps, paintMap } from './map-art.js'
import { span } from './grounds.js'

const $ = (id) => document.getElementById(id)
const nameOf = (id) => farms[id] ?? (id === 'shop' ? 'Gear Workshop' : 'Loading Dock')
const fractionX = (x) => (x - bounds.x) / bounds.width
const fractionY = (z) => (z - bounds.z) / bounds.height
function place(el, x, z) {
  el.style.left = 100 * fractionX(x) + '%'
  el.style.top = 100 * fractionY(z) + '%'
}

export function farmMap(account, roster, stop, player, navigate) {
  const panel = $('farm-map')
  const view = $('map-window')
  const world = $('map-world')
  const key = $('map-key')
  const launch = $('map-button')
  const go = $('map-go')
  go.onclick = () => {
    panel.close()
    void navigate(selectedId)
  }
  $('map-store').onclick = () => {
    const distance = (p) => Math.hypot(p.x - here.x, p.z - here.z)
    const nearest = places
      .filter((p) => entrances.has(p.id) && unlocked(account.state, p.id))
      .sort((a, b) => distance(a) - distance(b))[0]
    panel.close()
    void navigate(nearest.id, true)
  }
  const steps = [1, 1.5, 2, 3, 4]
  let zoom, here, atlas, frontier, selectedId
  const entries = places.map((point) => {
    const { id, x, z } = point
    const farm = typeof id === 'number'
    const marker = document.createElement('button')
    marker.tabIndex = -1
    marker.className = farm ? 'map-label' : 'map-label service'
    const item = document.createElement('button')
    const icon = document.createElement('canvas')
    icon.width = icon.height = 96
    const number = document.createElement('span')
    number.textContent = farm ? rank(id) + 1 : id === 'shop' ? 'A' : 'B'
    const text = document.createElement('strong')
    text.textContent = nameOf(id) + (entrances.has(id) ? ' 📦' : '')
    item.append(number, icon, text)
    const compact = number.cloneNode(true)
    if (entrances.has(id)) compact.textContent += ' 📦'
    marker.append(compact, text.cloneNode(true))
    place(marker, x + (id === 'dock' ? 0.6 : 0), z + (farm ? 5.3 : id === 'shop' ? 5 : 3.6))
    world.append(marker)
    key.append(item)
    marker.onclick = item.onclick = () => locate(point)
    return { id, marker, item, icon, tile: farm ? id : id === 'shop' ? 14 : 13 }
  })
  function locate(point) {
    focus(point, Math.max(zoom, view.clientWidth < 600 ? 3 : 1))
  }
  const terrain = world.querySelector('canvas')
  terrain.onclick = (event) => {
    const x = bounds.x + (bounds.width * event.offsetX) / terrain.clientWidth
    const z = bounds.z + (bounds.height * event.offsetY) / terrain.clientHeight
    const hit = places.find((p) => {
      const farm = typeof p.id === 'number'
      return Math.abs(x - p.x) < (farm ? span / 2 : 3.6) && Math.abs(z - p.z) < (farm ? 8.7 : 5)
    })
    if (hit) locate(hit)
  }
  function focus(point, level) {
    selectedId = point.id
    go.disabled = typeof selectedId === 'number' && !unlocked(account.state, selectedId)
    go.textContent = (go.disabled ? '🔒 ' : 'Go to ') + nameOf(selectedId)
    zoom = level
    const factor = steps[zoom]
    world.style.width = factor * 100 + '%'
    view.scrollLeft = fractionX(point.x) * world.clientWidth - view.clientWidth / 2
    view.scrollTop = fractionY(point.z) * world.clientHeight - view.clientHeight / 2
    $('map-fit').textContent = factor + '×'
    $('map-in').disabled = zoom === steps.length - 1
    $('map-out').disabled = zoom === 0
    for (const entry of entries) {
      const selected = entry.id === point.id
      entry.item.setAttribute('aria-pressed', String(selected))
      entry.marker.classList.toggle('selected', selected)
    }
  }
  function changeZoom(delta) {
    const point = {
      x: bounds.x + (bounds.width * (view.scrollLeft + view.clientWidth / 2)) / world.clientWidth,
      z: bounds.z + (bounds.height * (view.scrollTop + view.clientHeight / 2)) / world.clientHeight,
      id: selectedId,
    }
    const level = zoom + delta
    focus(!zoom || !level ? here : point, level)
  }
  $('map-in').onclick = () => changeZoom(1)
  $('map-out').onclick = () => changeZoom(-1)
  $('map-fit').onclick = () => focus(here, 0)
  $('map-here').onclick = () => focus(here, Math.max(zoom, 2))
  $('map-close').onclick = () => panel.close()
  launch.hidden = false
  launch.onclick = () => {
    stop()
    const state = account.state
    here = location(state.active, player)
    if (!atlas) {
      atlas = mapStamps(roster)
      const size = atlas.width / 4
      for (const { icon, tile } of entries)
        icon
          .getContext('2d')
          .drawImage(
            atlas,
            (tile % 4) * size,
            Math.floor(tile / 4) * size,
            size,
            size,
            0,
            0,
            icon.width,
            icon.height,
          )
    }
    if (frontier !== state.frontier) {
      paintMap(terrain, atlas, state)
      frontier = state.frontier
    }
    for (const { item, marker, id } of entries) {
      const locked = typeof id === 'number' && !unlocked(state, id)
      for (const el of [item, marker]) {
        el.classList.toggle('locked', locked)
        el.setAttribute(
          'aria-label',
          'Locate ' +
            nameOf(id) +
            (entrances.has(id) ? ' · Warehouse entrance' : '') +
            (locked ? ' · Locked' : id === here.id ? ' · You are here' : ''),
        )
      }
    }
    $('map-here').querySelector('strong').textContent = nameOf(here.id)
    place($('map-player'), here.x, here.z)
    $('map-player').classList.toggle('near-top', here.z < -5.8)
    panel.showModal()
    focus(here, 0)
    key.scrollTop = 0
  }
  new ResizeObserver(() => {
    if (panel.open && zoom)
      focus(selectedId === here.id ? here : places.find((p) => p.id === selectedId), zoom)
  }).observe(view)
  // Touchscreens scroll natively. Dragging with a mouse should not select a farm.
  let drag
  view.onpointerdown = (e) => {
    if (!zoom || e.pointerType !== 'mouse' || e.button !== 0) return
    drag = { x: e.clientX, y: e.clientY, left: view.scrollLeft, top: view.scrollTop }
  }
  view.onpointermove = (e) => {
    if (!drag || !e.buttons) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) < 5 && !view.hasPointerCapture(e.pointerId)) return
    view.setPointerCapture(e.pointerId)
    view.scrollTo(drag.left - dx, drag.top - dy)
  }
  view.onpointerup = view.onpointercancel = () => {
    drag = null
  }
}
