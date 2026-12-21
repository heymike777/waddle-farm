import { capacity } from './backpack.js'
import { ovenBatch } from './baking.js'
import { costs, roundBonus, henSlot } from './economy.js'
import { dairy } from './mixed-pen.js'
import { millAt } from './mill.js'
import { sale } from './rules.js'
import { ripe, plots, station, buildSites, nearSite } from './work-sites.js'
export const farms = [
  'Carrot Valley',
  'Potato Hills',
  'Sunny Coop',
  'Woolly Meadows',
  'Windmill Fields',
  'Milk Creek',
  'Honeybread Village',
  'Blossom Orchard',
  'Wheat Fields',
  'Harvest Festival',
]
export const hints = [
  'Stand on the coin platform to the left to open Potato Hills. Each star gives 250 XP.',
  'Deliver potatoes to the purple stall. Walk right to visit the carrot stand. Each product has its own limit. Upgrade all limits at the backpack pad.',
  'Bring wheat from Wheat Fields to the trough. Collect eggs from the nests. Buy three more nests, then a basket for 600 extra eggs.',
  'Fill the trough with grass. Collect wool at the shelves and sell it at the teal stall. Expand the shelves, then buy a big basket.',
  'Bring grain from Wheat Fields to the mill. Every 3 wheat makes 1 sack of flour. Pick up the sacks and sell them at the purple stall.',
  'Feed cows 2 wheat from Wheat Fields and 1 carrot from Carrot Valley. Collect milk and bring it to the blue stall.',
  'Walk to the oven and queue up to four batches. Bring flour from Windmill Fields, milk from Milk Creek and eggs from Sunny Coop.',
  'Bring apples to the hive. Stand on a pad to add a hive. Blossom sites speed up production. Tap a built hive to move it.',
  'Walk over wheat. Store it in the shared warehouse or hire a harvester. Hire a transporter at the coop, mill or dairy to collect wheat from here.',
  '+' + roundBonus + ' coins for each round of four stalls. Every tenth order at each stall pays double.',
]
export const markets = ['Vegetables', 'Dairy', 'Bakery', 'Honey']
export const labels = [
  'Wheat',
  'Carrots',
  'Eggs',
  'Wool',
  'Flour',
  'Milk',
  'Bread',
  'Croissant',
  'Cupcake',
  'Cake',
  'Apples',
  'Honey',
]
export const icons = ['🌾', '🥕', '🥚', '🧶', '🥣', '🥛', '🍞', '🥐', '🧁', '🎂', '🍎', '🍯']
export const festivalStalls = [
  [-2.78, 4.14],
  [2.12, 0.32],
  [-3.13, -2.3],
]
export const dairyInputs = [
  [0, 2],
  [1, 1],
]
export const recipes = [
  [[4, 2]],
  [
    [4, 2],
    [5, 1],
  ],
  [
    [4, 1],
    [5, 1],
    [2, 1],
  ],
  [
    [4, 3],
    [5, 2],
    [2, 2],
  ],
]
const counters = [sale, { x: -1.6, z: 3.45 }, { x: 1, z: 0.7 }, { x: -2.15, z: -2.4 }]
export const sites = ['Apple grove', 'Creek', 'Flower lane', 'Hill', 'Barn', 'Rose garden']
export const prime = [0, 2, 5]
export const workers = ['Harvester', 'Rancher', 'Carrier', 'Baker', 'Seller']
// Preserve original purchase indices in saved farms.
export const openPad = (i, j) =>
  !{ 4: [1], 5: [3, 4, 5], 6: [1, 2, 3, 4, 5, 6, 7], 8: [1, 2, 3, 5, 6, 7], 9: [4, 5, 6] }[i]?.includes(j)
const coopLabels = ['Add a hen', 'Faster feeding', 'Add 3 nests']
const dairyLabels = ['Expand dairy barn', 'Faster milking', 'Add a cow']
const upgradeLabels = [
  [],
  [],
  ['Add a hen', 'Faster feeding', 'Feed keeper', 'Egg seller', 'Add 3 nests'],
  ['Add a sheep', 'Expand pasture', 'Sharper shears', 'Feed keeper', 'Wool seller', 'More shelves'],
  ['Build second mill', 'Double wheat', 'Miller'],
  [...dairyLabels, ...coopLabels, 'Farmhand'],
  ['Faster oven', 'Double wheat', ...coopLabels, ...dairyLabels, 'Baker'],
  [...sites.map((name, i) => name + (prime.includes(i) ? ' ✿' : '')), 'Beekeeper'],
  [...workers, ...coopLabels],
  [...markets.map((name) => name + ' stall'), ...dairyLabels, 'Trader'],
]
export const upgrades = upgradeLabels.map((names, i) =>
  names.map((name, j) => [name, costs[i][j].length, costs[i][j][0]]),
)
export const storagePad = (i, j) =>
  ((i === 2 || i === 3) && j === i + 2) || (i >= 4 && henSlot[i] >= 0 && j === henSlot[i] + 2)
export function upgradeOffer(i, j, s) {
  const [label, limit] = upgrades[i][j]
  const level = Math.min(limit - 1, s.upgrades[j] ?? 0)
  return [storagePad(i, j) && level ? 'Big basket' : label, limit, costs[i][j][level]]
}
const count = (n) => n.toString(2).split('1').length - 1
export function stageProgress(i, s = {}) {
  const { sales = 0, units = 0, extra = 0, flags = 0, site = 0, mask = 0, upgrades: u = [0, 0] } = s
  const goals = [
    [],
    [],
    [
      ['Sell eggs', units, 40],
      ['Keep five hens', 2 + u[0], 5],
      ['Serve customers', sales, 30],
    ],
    [
      ['Sell wool', units, 60],
      ['Keep eight sheep', 3 + u[0], 8],
      ['Expand the pasture', u[1], 2],
    ],
    [
      ['Sell flour', units, 50],
      ['Build a second mill', u[0], 1],
      ['Process wheat', extra, 200],
    ],
    [
      ['Fill milk orders', sales, 25],
      ['Sell milk', units, 80],
      ['Improve the barn and milking', u[0] + u[1], 4],
    ],
    [
      ['Sell pastries', units, 40],
      ['Master recipes', count(flags), 4],
      ['Bake cakes', extra, 10],
    ],
    [
      ['Sell honey', units, 60],
      ['Build hives', count(site), 6],
      ['Fill blossom sites', mask & 4 ? 3 : count(site & 37), 3],
    ],
    [
      ['Fill orders', sales, 60],
      ['Hire both workers', Number(!!u[0]) + Number(!!u[4]), 2],
      ['Sell wheat', units, 100],
    ],
    [
      ['Serve customers', sales, 100],
      ['Fill special orders', extra, 10],
      ['Upgrade all stalls', u.slice(0, 4).reduce((a, b) => a + b, 0), 8],
    ],
  ][i].map(([label, value, target]) => ({ label, value, target }))
  return { goals, stars: count(mask), complete: !!(mask & 1) }
}
export function orderFor(i, s, k = 0) {
  const q = 2 + (s.sales % 3)
  const festival = i === 9 ? [[[1, 5, 6, 11][k], s.stalls[k] % 10 === 9 ? 4 : 2]] : []
  return [
    [],
    [],
    [[2, q]],
    [[3, q + 1]],
    [[4, 2 + (s.sales % 2)]],
    [[5, q]],
    [[6 + (s.sales % 4), 1]],
    [
      [11, q],
      [10, 2],
    ],
    [[0, q + 2]],
    festival,
  ][i]
    .map(([item, n], j) => [item, n - s.delivered[j]])
    .filter(([, n]) => n)
}

// The same counter can be served by the player and a helper. Read what the
// buyer accepted, independent of which backpack supplied the order.
export function deliveredCarrots(i, before, after) {
  if (i !== 5 && i !== 9) return 0
  if (i === 9 && after.stalls[0] === before.stalls[0]) return 0
  const due = (s) => orderFor(i, s).find(([id]) => id === 1)?.[1] ?? 0
  return due(before) - (after.sales > before.sales ? 0 : due(after))
}

// Resolve available contacts, recipes and timers. Only the program updates balances,
// consumes inputs and decides whether a job, sale or upgrade succeeds.
export function jobsFor(i, s, now, stall = 0) {
  if (i === 2 || i === 3) throw Error('Animal pens use world contacts')
  const stock = s.stock,
    order = orderFor(i, s, stall)
  const list = []
  function job(op, arg, product, verb, amount, inputs = [], slot = op) {
    const queued = s.jobs[slot - 1]
    if (queued) {
      if (list.some((x) => x.slot === slot)) return
      product = queued >> 4
      amount = queued & 15
      verb = product === 3 ? 'Shear sheep' : 'Collect ' + labels[product].toLowerCase()
      inputs = []
      arg = 0
      if (product === 11) op = 5
      if (product === 6 && i === 9) op = 4
    }
    const wait = !slot && ripe(i, s, now, product) >= 0 ? 0 : Math.max(0, s.ready[slot] - now)
    const missing = inputs.find(([id, n]) => stock[id] < n)
    const full = stock[product] >= capacity(s)
    list.push({
      op,
      arg,
      slot,
      product,
      amount,
      verb,
      inputs,
      wait,
      missing,
      full,
      icon: icons[product],
      disabled: !!(wait || missing || full),
    })
  }
  if (i === 7 || i === 8) job(0, 0, i === 7 ? 10 : 0, i === 7 ? 'Pick apples' : 'Gather wheat', 1)
  if (i === 4) {
    const mill = millAt(s, now)
    const { pickup, load, batch, wait } = mill
    const disabled = !pickup && !load
    const full = stock[4] >= capacity(s)
    const missing = disabled && !batch && !full ? [0, 3] : undefined
    list.push({
      op: 2,
      arg: 0,
      slot: 2,
      product: 4,
      icon: icons[4],
      mill,
      verb: pickup ? 'Collect flour' : 'Mill flour',
      amount: pickup || load || batch || 1,
      inputs: missing ? [missing] : [],
      wait: disabled ? wait : 0,
      missing,
      full,
      disabled,
    })
  }
  if (i === 5) job(3, 0, 5, 'Feed cows', dairy(s, i).amount, dairyInputs)
  if (i === 6) {
    const batch = ovenBatch(s, now)
    if (batch) {
      const { product, pickup, ready, next } = batch
      list.push({
        op: 4,
        slot: 4,
        arg: 0,
        batch,
        product,
        amount: pickup,
        inputs: [],
        icon: icons[product],
        verb: 'Collect ' + labels[product].toLowerCase(),
        wait: ready ? 0 : next,
        full: ready > 0 && !pickup,
        disabled: !pickup,
      })
    } else {
      for (let k = 0; k < 4; k++) job(4, k, 6 + k, 'Bake ' + labels[6 + k].toLowerCase(), 1, recipes[k])
    }
  }
  if (i === 7) job(5, 0, 11, 'Make honey', 1 + count(s.site), [[10, 1]], 4)
  const missing = order.filter(([id, n]) => stock[id] < n)
  const ship = {
    op: 7,
    arg: stall,
    icon: '🧺',
    verb: missing.length ? 'Deliver part' : 'Deliver order',
    inputs: order,
    disabled: i === 9 ? !!missing.length : !order.some(([id]) => stock[id] > 0),
  }
  function supply(id) {
    // A shared oven can have a different recipe queued. Empty it first.
    const action = list.find((x) => x.product === id) ?? list.find((x) => x.slot === 4 && s.jobs[3])
    if (!action || (action.product !== id && !s.jobs[3])) return
    return action.missing ? supply(action.missing[0]) : action
  }
  const paths = missing.map(([id]) => supply(id)).filter(Boolean)
  const next = paths.find((x) => !x.disabled) ?? (!ship.disabled ? ship : paths[0])
  return { order, list: [...list, ship], next }
}
export function jobPoint(i, s, job, now) {
  const { op, arg } = job
  if (op === 0 || op === 6) return plots[ripe(i, s, now, job.product)]
  if (op === 8 || op === 10 || op === 11) return buildSites[i][arg]
  if (op === 7) return counters[arg]
  return station(i, op)
}
export function atJob(i, s, job, p) {
  const q = jobPoint(i, s, job, Math.floor(p.at / 1000))
  return (
    (q && nearSite(p, q, job.op >= 8 ? 620 : job.op === 7 ? 930 : 760)) ||
    (i === 4 && job.op === 2 && !!s.upgrades[0] && nearSite(p, buildSites[4][0], 760))
  )
}

// The recipe picker needs ingredient checks even while a batch is running.
// Resolve it against an empty oven without changing the real pickup action.
export function ovenMenu(s, t) {
  const empty = { ...s, jobs: [0, 0, 0, 0], ready: [0, 0, 0, 0, 0] }
  const { list, order } = jobsFor(6, empty, t)
  return { choices: list.filter((j) => j.op === 4), requested: order[0][0] }
}

export function worldJobs(i, s, t) {
  const { list: jobs, order } = jobsFor(i, s, t)
  // One contact at the empty oven, never automatically spend ingredients.
  // While occupied, jobsFor already returns just the actual batch for pickup.
  if (i === 6 && !s.jobs[3]) {
    const choices = jobs.filter((j) => j.op === 4)
    return [{ op: 4, inputs: [], choices, requested: order[0][0] }, jobs.at(-1)]
  }
  const list = jobs.filter((j) => j.op !== 0 && j.op !== 6)
  if (i === 9) for (let k = 1; k < 4; k++) list.push(jobsFor(i, s, t, k).list.at(-1))
  return list
}
