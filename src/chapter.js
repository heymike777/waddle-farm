export const farms = [
  'Carrot Valley',
  'Potato Hills',
  'Sunny Coop',
  'Woolly Meadows',
  'Windmill Fields',
  'Milk Creek',
  'Honeybread Village',
  'Blossom Orchard',
  'Golden Acres',
  'Harvest Festival',
]
export const hints = [
  'Stand on the coin platform to the left to open Potato Hills. Each star gives 250 XP.',
  'Deliver potatoes to the purple stall. Walk right to visit the carrot stand. Both crops share your bag.',
  'Walk through wheat, fill the trough, then collect eggs from the nests and overflow basket for the egg stand.',
  'Walk through grass, fill the trough, then collect wool from the basket and take it to the teal stand.',
  'Load three wheat per sack of flour. A second mill doubles the batch.',
  'Combine milk, eggs and carrots. Deliver in parts and get paid for the full basket.',
  'Mill flour and gather milk and eggs. Follow the recipe for each pastry.',
  'Pick apples and harvest honey. Hives beside blossoms speed up both harvests.',
  'Hire a crew and switch roles on or off. Shifts share the oven timer. Bake by hand until you hire a baker.',
  'Manage four stalls. Every tenth order at each stall is a double-pay special.',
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
export const stops = [
  [-2.1, -5.3],
  [-2.1, -0.9],
  [0.95, -2.8],
  [-1.95, 2.15],
  [1.16, 4.74],
  [-1.6, 3.45],
  [1, 0.7],
  [-2.15, -2.4],
]
export const sites = ['Apple grove', 'Creek', 'Flower lane', 'Hill', 'Barn', 'Rose garden']
export const prime = [0, 2, 5]
export const workers = ['Farmer', 'Rancher', 'Carrier', 'Baker', 'Seller']
export const upgrades = [
  [],
  [],
  [
    ['Add a hen', 3, 24],
    ['Faster feeding', 2, 40],
    ['Feed keeper', 1, 32],
    ['Egg seller', 1, 48],
  ],
  [
    ['Add a sheep', 5, 24],
    ['Expand pasture', 2, 40],
    ['Sharper shears', 2, 32],
    ['Feed keeper', 1, 32],
    ['Wool seller', 1, 48],
  ],
  [['Build second mill', 1, 60]],
  [
    ['Expand dairy barn', 2, 48],
    ['Faster milking', 2, 48],
  ],
  [['Faster oven', 2, 60]],
  sites.map((name, i) => [name + (prime.includes(i) ? ' ✿' : ''), 1, 36]),
  workers.map((name) => [name, 1, 48]),
  markets.map((name) => [name + ' stall', 2, 48]),
]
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
      ['Fill mixed orders', sales, 25],
      ['Sell milk', units, 80],
      ['Upgrade both barns', u[0] + u[1], 4],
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
      ['Hire workers', u.filter(Boolean).length, 5],
      ['Automate a bread sale', extra, 1],
    ],
    [
      ['Serve customers', sales, 100],
      ['Fill special orders', extra, 10],
      ['Upgrade all stalls', u.reduce((a, b) => a + b, 0), 8],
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
    [
      [5, q],
      [2, 2],
      [1, 3],
    ],
    [[6 + (s.sales % 4), 1]],
    [
      [11, q],
      [10, 2],
    ],
    s.sales % 4 === 3 ? [[2, 2]] : [[6, 1]],
    festival,
  ][i]
    .map(([item, n], j) => [item, n - s.delivered[j]])
    .filter(([, n]) => n)
}

// These are previews for the action buttons. Only the program updates balances,
// consumes inputs and decides whether a job, sale or upgrade succeeds.
export function jobsFor(i, s, now, stall = 0) {
  if (i === 2 || i === 3) throw Error('Animal pens use world contacts')
  const u = s.upgrades,
    stock = s.stock,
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
    const wait = Math.max(0, s.ready[slot] - now)
    const missing = inputs.find(([id, n]) => stock[id] < n)
    const full = stock[product] + amount > 255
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
      loc: [0, 1, 2, 2, 3, 3, 0][op],
      disabled: !!(wait || missing || full),
    })
  }
  job(0, 0, i === 7 ? 10 : 0, i === 7 ? 'Pick apples' : 'Gather wheat', i === 7 ? 3 + count(s.site & 37) : 9)
  if ([5, 9].includes(i)) job(6, 0, 1, 'Pick carrots', 4, [], 0)
  if ([5, 6, 8].includes(i)) job(1, 0, 2, 'Feed hens', 3, [[0, 1]])
  if ([4, 6, 8, 9].includes(i)) {
    const sacks = i === 4 ? 1 + u[0] : 2
    job(2, 0, 4, 'Mill flour', sacks, [[0, 3 * sacks]])
  }
  if ([5, 6, 9].includes(i)) job(3, 0, 5, 'Feed cows', i === 5 ? 3 + u[0] : 3, [[0, 2]])
  if ([6, 8, 9].includes(i))
    for (let k = 0; k < (i === 6 ? 4 : 1); k++)
      job(4, k, 6 + k, 'Bake ' + labels[6 + k].toLowerCase(), 1, recipes[k])
  if ([7, 9].includes(i))
    job(5, 0, 11, 'Make honey', i === 7 ? 1 + count(s.site) : 3, i === 7 ? [[10, 1]] : [], 4)
  const missing = order.filter(([id, n]) => stock[id] < n)
  const ship = {
    op: 7,
    arg: stall,
    loc: 4 + stall,
    icon: '🧺',
    verb: missing.length ? 'Deliver part' : 'Deliver order',
    inputs: order,
    disabled: i === 9 ? !!missing.length : !order.some(([id]) => stock[id] > 0),
  }
  function supply(id) {
    // A shared oven can have a different recipe queued. Empty it first.
    const action = list.find((x) => x.product === id) ?? list.find((x) => x.slot === 4)
    if (!action) throw Error('Missing production station')
    return action.missing ? supply(action.missing[0]) : action
  }
  const paths = missing.map(([id]) => supply(id))
  const next = paths.find((x) => !x.disabled) ?? (!ship.disabled ? ship : paths[0])
  return { order, list: [...list, ship], next }
}
export function crewReady(s, t) {
  if (!s.flags || s.jobs[3] || s.ready[4] > t) return false
  const [w, , egg, , flour, , bread] = s.stock
  const f = s.flags
  // The crew and oven share a cooldown. Leave the oven available when
  // the current order needs bread and only the player can bake it.
  if (!(f & 8) && !bread && flour >= 2 && s.sales % 4 !== 3) return false
  return !!(
    (f & 1 && w <= 246 && s.ready[0] <= t) ||
    (f & 2 && w > 0 && egg <= 252) ||
    (f & 4 && w >= 6 && flour <= 253) ||
    (f & 8 && flour >= 2 && bread < 255) ||
    (f & 16 && (s.sales % 4 === 3 ? egg >= 2 : bread >= 1))
  )
}
