import { encodeOutfit } from './outfits.js'
import { unload } from './truck.js'
import { capacity, upgradePad, crewOutside, fits } from './backpack.js'
import {
  activeCrew,
  henSlot,
  helperSlot,
  costs,
  isHire,
  onShift,
  migrateDeposit,
  products as prices,
  shiftSeconds,
  orderMultiplier,
  orderBonus,
  festivalPrices,
  roundBonus,
} from './economy.js'
import { settleCoop, visitCoop, restartCoop, dairy, mixedAt } from './mixed-pen.js'
import { applyMill } from './mill.js'
import { applyCut } from './work-sites.js'
import { home } from './farmhand.js'
import { joinEstate, padPrice, pads, legacyFrontier, unlocked, landCost, onLandPad } from './estate.js'
// Browser-only test wallet. Its identifier, inventory and saves are never sent
// to Solana. Reuse the game's order and production previews for local play.
import { penVisit, resumePen } from './coop.js'
import { readStage, stageSize } from './chain.js'
import { farms, jobsFor, atJob, orderFor, stageProgress, upgradeOffer, crewReady, prime } from './chapter.js'
import { adventure } from './progression.js'
import { largestOrder, price, potatoPrice, orderSize, queueDelay } from './market.js'
import { plotAt, sale, saleRadius, gardenDelayMs, regrow, harvestDelay, throwDelay } from './rules.js'

export const demoKey = 'pocket-harvest.demo.v1'

function freshField(i) {
  if (i >= 2) return readStage(new Uint8Array(stageSize))
  const ready = Array(20).fill(0)
  if (i === 0) ready[14] = ready[15] = Date.now() + gardenDelayMs(false, false)
  return {
    coins: 0,
    sales: 0,
    received: 0,
    inventory: i === 0 ? 4 : 0,
    worker: false,
    position: { x: 0, z: 0.81 },
    ready,
    pickAt: 0,
    throwAt: 0,
  }
}

function snapshot(profile) {
  const { fields, active, rev } = profile
  for (const [i, s] of fields.entries())
    if (i >= 4) while (s.upgrades.length < costs[i].length) s.upgrades.push(0)
  joinEstate(fields, active)
  let xp = 0
  const stars = fields.map((s, i) => {
    if (i < 2) {
      const field = adventure(s.sales, s.worker, false, i, s)
      xp += field.xp
      return field.goals.reduce((mask, goal, j) => (goal.value >= goal.target ? mask | (1 << j) : mask), 0)
    }
    const progress = stageProgress(i, s)
    xp += s.stageXp + progress.stars * 250
    return s.mask
  })
  return {
    version: 3,
    truck: profile.truck,
    wardrobe: profile.wardrobe,
    rev,
    active,
    fields,
    stars,
    xp,
    frontier: profile.frontier,
    paid: profile.paid,
    ...fields[active],
  }
}

function play(s, i, { type, x, z, plot, at }) {
  const potatoes = i === 1
  const hand = type === 'hand'
  if (hand) {
    const last = s.hand ?? home
    const target = plot === 20 ? sale : plotAt(plot)
    if (
      !onShift(s, 0, Math.floor(at / 1000)) ||
      !Number.isInteger(plot) ||
      plot < 0 ||
      plot > 20 ||
      Math.hypot(x - target.x, z - target.z) > (plot === 20 ? saleRadius : 0.62) ||
      (last.at && (at - last.at < 260 || Math.hypot(x - last.x, z - last.z) > (at - last.at) * 0.004 + 0.01))
    )
      throw Error('Invalid farmhand visit')
    s.hand = { x, z, at, cargo: last.cargo }
    type = plot === 20 ? 'give' : 'pick'
  } else s.position = { x, z, at }
  if (type === 'pad') {
    const id = Number(plot === 3)
    const p = pads[id]
    const cost = padPrice(s, id, i, Math.floor(at / 1000))
    if (!cost || (!id && plot !== upgradePad(s.bag)) || Math.hypot(x - p.x, z - p.z) > 0.78 || s.coins < cost)
      throw Error('Unavailable pad')
    s.coins -= cost
    if (id) {
      s.worker = true
      s.until = [Math.floor(at / 1000) + shiftSeconds]
      s.hand = { ...home, cargo: s.hand?.cargo ?? 0, at }
    } else s.bag++
  } else if (type === 'pick') {
    if (s.ready[plot] > at) throw Error('Unavailable crop')
    if (hand) {
      if (s.hand.cargo >= largestOrder) throw Error('Unavailable crop')
      s.hand.cargo++
    } else if (s.inventory >= capacity(s) || !Number.isInteger(plot) || plot < 0 || plot >= 20)
      throw Error('Bag full or invalid crop')
    else s.inventory++
    s.ready[plot] = at + gardenDelayMs(potatoes, onShift(s, 0, Math.floor(at / 1000)))
    if (!hand) s.pickAt = at + harvestDelay * 1000
  } else {
    if (hand) {
      if (!s.hand.cargo || s.throwAt > at) throw Error('Unavailable delivery')
      s.hand.cargo--
    } else if (type !== 'give' || !s.inventory) throw Error('No matching crop')
    else s.inventory--
    s.throwAt = at + throwDelay * 1000
    if (++s.received === orderSize(s.sales)) {
      s.coins += s.received * (potatoes ? potatoPrice : price)
      s.sales++
      s.received = 0
      s.throwAt = at + queueDelay * 1000
    }
  }
}

function deliver(s, i, stall) {
  // Compute the whole basket before subtracting any partial deliveries.
  const order = orderFor(i, { ...s, delivered: [0, 0, 0] }, stall)
  let value = 0
  for (const [j, [id, n]] of order.entries()) {
    const moved = Math.min(s.stock[id], n - s.delivered[j])
    s.stock[id] -= moved
    s.delivered[j] += moved
    value += n * (i === 9 ? festivalPrices[stall] : prices[id])
  }
  if (orderFor(i, s, stall).length) return
  s.delivered.fill(0)
  s.sales++
  if (order[0][0] !== 1) s.units += order[0][1]
  const round = i === 9 && s.stalls.every((v, k) => k === stall || v > s.stalls[stall])
  if (i === 9) {
    if (++s.stalls[stall] % 10 === 0) {
      s.extra++
      value *= 2
    }
    value += Math.floor((value * s.upgrades[stall]) / 4)
  }
  value = value * orderMultiplier[i] + orderBonus[i] + (round ? roundBonus : 0)
  s.coins += value
  s.stageXp += 10 + Math.floor(value / 2)
}

function shift(s, t) {
  if (!crewReady(s, t)) return
  const stock = s.stock,
    flags = activeCrew(s, t)
  if (flags & 1 && fits(s, 0) && s.ready[0] <= t) {
    stock[0] += Math.min(9, capacity(s) - stock[0] - (s.outside?.[0] ?? 0))
    s.ready[0] = t + regrow.wheat
    delete s.plotEnds
  }
  if (flags & 2) {
    settleCoop(s, 8, t)
    for (let k = 0; k < 6 && fits(s, 2); k++) if (s.site & (1 << k)) visitCoop(s, 8, 12, k)
    const n = Math.min(s.stored, Math.max(0, capacity(s) - stock[2] - (s.outside?.[2] ?? 0)))
    s.stored -= n
    stock[2] += n
    const load = Math.min(3, stock[0], mixedAt(s, 8, t).room)
    s.feed += load
    stock[0] -= load
    restartCoop(s, 8, t)
  }
  if (flags & 4 && stock[0] >= 6 && fits(s, 4, 2)) {
    stock[0] -= 6
    stock[4] += 2
  }
  if (flags & 8 && stock[4] >= 2 && fits(s, 6)) {
    stock[4] -= 2
    stock[6]++
  }
  const [[item, amount]] = orderFor(8, s)
  if (flags & 16 && stock[item] >= amount) {
    deliver(s, 8, 0)
    if (item === 6 && (flags & 13) === 13) s.extra = 1
  }
  s.ready[4] = t + 8
}

function duration(i, s, { op, arg }) {
  const u = s.upgrades
  if (op === 3) return dairy(s, i).seconds
  if (op === 4) return 5 + arg - (i === 6 ? u[0] : 0)
  if (op === 5) return i === 7 ? 9 - 2 * prime.filter((k) => u[k]).length : 7
  return 5
}

function runJob(s, i, job, t) {
  const { slot, product, amount, op, arg } = job
  if (op === 7) return deliver(s, i, arg)
  if (s.jobs[slot - 1]) {
    const picked = Math.min(amount, capacity(s) - s.stock[product])
    s.stock[product] += picked
    s.jobs[slot - 1] = amount === picked ? 0 : (product << 4) | (amount - picked)
    if (i === 6 && op === 4) {
      s.flags |= 1 << (product - 6)
      if (product === 9) s.extra++
    }
  } else {
    for (const [id, n] of job.inputs) s.stock[id] -= n
    s.jobs[slot - 1] = (product << 4) | amount
    s.ready[slot] = t + duration(i, s, job)
  }
}

// Use a separate basket while applying the same contact and payment rules.
function tendPen(s, zone, { op, arg, x, z, at }) {
  const role = Number(op >= 16)
  const t = Math.floor(at / 1000)
  const cargo = s.jobs[role + 1]
  if (
    !onShift(s, zone + role, t) ||
    t - s.handTimes[role] < 2 ||
    t < Math.max(...s.handTimes) ||
    at < s.position.at ||
    (op === 14 && cargo) ||
    (op === 16 && cargo >= 6) ||
    ((op === 15 || op === 17) && !cargo)
  )
    throw Error('Invalid pen worker')
  const item = role ? zone : 0
  const task = [0, 1, arg === 6 ? 13 : 12, 7][op - 14]
  const stock = s.stock
  s.stock = Array(12).fill(0)
  s.stock[item] = cargo
  penVisit(s, { op: task, arg: task === 13 ? 0 : arg, x, z, at }, zone, true)
  if (task === 7) deliver(s, zone, 0)
  s.jobs[role + 1] = s.stock[item]
  s.stock = stock
  s.handTimes[role] = t
}

function production(s, i, { op, arg, at, x, z }) {
  const t = Math.floor(at / 1000)
  const u = s.upgrades
  if (i === 8) s.flags = activeCrew(s, t)
  const pen = i === 2 || i === 3
  if (op === 8 || op === 10 || op === 11 || (!pen && op !== 0 && op !== 6 && op !== 9)) {
    if (!atJob(i, s, { op, arg }, { x, z, at })) throw Error('Out of reach')
  }
  const coop = i >= 4 && henSlot[i] >= 0 && [1, 8, 12, 13].includes(op)
  if (coop) settleCoop(s, i, t)
  if (pen) {
    if (op >= 14) tendPen(s, i, { op, arg, at, x, z })
    else penVisit(s, { op, arg, at, x, z }, i)
  }
  if (op === 8 || op === 10 || op === 11) s.position = { x, z, at }
  if (op === 8) {
    const [, limit, cost] = upgradeOffer(i, arg, s)
    const rental = isHire(i, arg)
    if ((rental ? onShift(s, arg, t) : u[arg] >= limit) || s.coins < cost) throw Error('Upgrade unavailable')
    if (i === 4 && !rental) applyMill(s, t, true)
    s.coins -= cost
    if (rental) {
      u[arg] = 1
      s.until ??= Array(6).fill(0)
      s.until[arg] = t + shiftSeconds
      if (helperSlot[i] === arg) s.assistant = { at: t, stock: s.assistant?.stock ?? Array(12).fill(0) }
      if (i === 8) s.ready[4] = Math.max(s.ready[4], t)
    } else u[arg]++
    if (pen) resumePen(s, i, t)
    if (pen && arg >= i && arg < i + 2) {
      s.handTimes ??= [0, 0]
      s.handTimes[arg - i] = t
    }
    if (i === 7 && !rental) s.site |= 1 << arg
    if (i === 8 && rental) s.flags |= 1 << arg
  } else if (i === 2 || i === 3) {
    if (op === 7) deliver(s, i, 0)
  } else if (coop) {
    visitCoop(s, i, op, arg)
    s.position = { x, z, at }
  } else if (op === 0 || op === 6) {
    applyCut(i, s, { op, arg, at, x, z })
    s.position = { x, z, at }
  } else if (op === 9 && i === 8) shift(s, t)
  else if (op === 10 && i === 8 && arg < 5 && onShift(s, arg, t)) s.flags ^= 1 << arg
  else if (op === 11 && i === 7 && arg < 6 && u[arg] && u.slice(0, 6).includes(0)) {
    const free = u.indexOf(0)
    u[free] = 1
    u[arg] = 0
    s.site ^= (1 << arg) | (1 << free)
  } else {
    const job = jobsFor(i, s, t, op === 7 ? arg : 0).list.find((j) => j.op === op && j.arg === arg)
    if (!job || job.disabled) throw Error('Task unavailable')
    s.position = { x, z, at }
    if (job.mill) applyMill(s, t)
    else runJob(s, i, job, t)
  }
  if (coop) restartCoop(s, i, t)
  stageProgress(i, s).goals.forEach(({ value, target }, j) => {
    if (value >= target) s.mask |= 1 << j
  })
}

function assist(s, i, action, now) {
  const op = action.op - 20,
    t = Math.floor(action.at / 1000)
  const hand = s.assistant
  if (
    !hand ||
    ![0, 1, 2, 3, 4, 5, 6, 7, 12, 13].includes(op) ||
    !onShift(s, helperSlot[i], now) ||
    t >= s.until[helperSlot[i]] ||
    t < hand.at + 2 ||
    t > now + 2 ||
    t < now - 20 ||
    action.at < s.position.at
  )
    throw Error('Invalid assistant visit')
  // Only the helper's own goods may be processed or sold.
  const worker = { ...s, stock: hand.stock, bag: 0 }
  production(worker, i, { ...action, op })
  hand.at = t
  Object.assign(s, worker, { stock: s.stock, bag: s.bag, position: s.position })
}

export function localFarm(storage, { demo = false } = {}) {
  const saveKey = demo ? demoKey : 'pocket-harvest.local.v1'
  const load = () => JSON.parse(storage.getItem(saveKey))
  const save = (profile) => storage.setItem(saveKey, JSON.stringify(profile))
  let profile = load()
  if (!profile) {
    profile = {
      wallet: (demo ? 'demo-' : 'test-') + crypto.randomUUID(),
      rev: 0,
      economy: 2,
      active: 0,
      frontier: demo ? 6 : 0,
      paid: 0,
      fields: farms.map((_, i) => freshField(i)),
    }
    if (demo) profile.fields[0].coins = 50_000
    save(profile)
  }
  if (profile.frontier === undefined) {
    profile.frontier = legacyFrontier(profile.active, snapshot(profile).stars)
    profile.paid = 0
    save(profile)
  }
  if (profile.economy !== 2) {
    migrateDeposit(profile)
    profile.economy = 2
    save(profile)
  }
  const { wallet } = profile
  return {
    wallet,
    state: snapshot(profile),
    update(rev, op, payload) {
      // Read a fresh copy so a stale tab cannot overwrite a newer save.
      const current = load()
      if (current.wallet !== wallet || current.rev !== rev) throw Error('Local save changed')
      if (op === 14) {
        encodeOutfit(payload)
        const { character, look } = payload
        current.wardrobe = { character, looks: { ...current.wardrobe?.looks, [character]: { ...look } } }
        current.rev++
        save(current)
        return snapshot(current)
      }
      const now = Math.floor(Date.now() / 1000)
      for (const [i, f] of current.fields.entries()) {
        for (let j = 0; j < 6; j++)
          if (isHire(i, j) && onShift(f, j, now) && !f.until?.[j]) {
            f.until ??= Array(i < 2 ? 1 : 6).fill(0)
            f.until[j] = now + shiftSeconds
          }
      }
      for (const [zone, f] of current.fields.entries())
        if (zone >= 4) while (f.upgrades.length < costs[zone].length) f.upgrades.push(0)
      joinEstate(current.fields, current.active)
      const i = current.active,
        s = current.fields[i]
      if (op === 1) {
        for (const action of payload) {
          const zone = action.type === 'hand' ? action.zone : i
          if (zone !== 0 && zone !== 1) throw Error('Invalid garden')
          play(current.fields[zone], zone, action)
        }
      } else if (op === 7 && Number.isInteger(payload) && payload !== i && unlocked(current, payload)) {
        const crew = current.fields[8]
        crew.outside = crewOutside(current.fields)
        crew.flags = activeCrew(crew, now)
        if (crew.flags && !crew.jobs[3]) {
          if (!crew.ready[4]) crew.ready[4] = now + 8
          for (let n = 0; n < 8 && crewReady(crew, now); n++) {
            // Skip idle time while the farmer waits for the next harvest.
            const shiftAt = crewReady(crew, crew.ready[4]) ? crew.ready[4] : crew.ready[0]
            production(crew, 8, { op: 9, arg: 0, at: shiftAt * 1000 })
          }
          if (crew.ready[4] <= now) crew.ready[4] = now + 8
        }
        delete crew.outside
        current.active = payload
      } else if (op === 12) {
        const { plot, x, z, at } = payload
        if (
          i !== current.frontier ||
          plot !== i + 1 ||
          !current.fields[plot] ||
          !onLandPad(payload) ||
          !s.coins
        )
          throw Error('Land unavailable')
        const amount = Math.min(1000, s.coins, landCost(plot) - current.paid)
        s.coins -= amount
        s.position = { x, z, at }
        current.paid += amount
        if (current.paid === landCost(plot)) {
          current.frontier = plot
          current.paid = 0
        }
      } else if (op === 15) unload(current, payload, Date.now())
      else if (op === 10 && i >= 2 && payload.op < 14) production(s, i, payload)
      else if (op === 11 && payload.zone <= current.frontier && helperSlot[payload.zone] >= 0)
        assist(current.fields[payload.zone], payload.zone, payload, now)
      else if (
        op === 11 &&
        payload.zone <= current.frontier &&
        [2, 3].includes(payload.zone) &&
        [14, 15, 16, 17].includes(payload.op)
      )
        production(current.fields[payload.zone], payload.zone, payload)
      else throw Error('Invalid local action')
      joinEstate(current.fields, current.active)
      current.rev++
      save(current)
      return snapshot(current)
    },
  }
}
