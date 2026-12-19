// The first three orders fit the starter backpack. Larger ones can be delivered in parts.
const orders = [4, 2, 3, 5, 3, 6, 2, 4, 6, 3, 5, 2]
export const customerSpot = { x: 2.403, z: 6.12 }
export const price = 4
export const potatoPrice = 6
export const largestOrder = Math.max(...orders)
const clamp = (x) => Math.min(1, Math.max(0, x))
const smooth = (x) => x * x * (3 - 2 * x)
const leaveAt = 0.39
const approachAt = 0.62
const walkTime = 0.84
const exitTime = 3.25

// North row buyers turn back along the stall instead of walking out into the creek.
// Each stop includes the heading of the basket while waiting.
const bankStops = [
  [customerSpot.x, customerSpot.z, -1.02],
  [3.59, 7.24, -1.85],
  [5.18, 7.57, -1.48],
  [6.57, 6.93, -0.99],
  [6.83, 5.37, -0.34],
  [6.83, 3.8, -0.22],
  [6.83, 2.23, -0.23],
]
function bankPose(place) {
  const j = Math.min(Math.floor(place), bankStops.length - 2)
  const [x, z, angle] = bankStops[j]
  const [nextX, nextZ, nextAngle] = bankStops[j + 1]
  const t = Math.min(1, place - j)
  return {
    x: x + (nextX - x) * t,
    z: z + (nextZ - z) * t,
    angle: angle + (nextAngle - angle) * t,
  }
}

export const orderSize = (sales) => orders[sales % orders.length]
// Prefix sums include only complete orders and work for arbitrarily many cycles.
const sold = [0]
for (const size of orders) sold.push(sold.at(-1) + size)
export const soldCarrots = (sales) =>
  Math.floor(sales / orders.length) * sold.at(-1) + sold[sales % orders.length]
export function soldPotatoes(sales) {
  return orders.reduce(
    (sum, size, i) =>
      i % 2 ? sum : sum + size * (Math.floor(sales / orders.length) + Number(i < sales % orders.length)),
    0,
  )
}
export const queueDelay = approachAt + walkTime
export const throwDuration = 1 / 2.35

export function market(count, sales = 0, received = 0, hills = false, riverside = false) {
  const customers = Array.from({ length: count }, (_, id) => ({
    id,
    potatoes: false,
    received: 0,
    servedAt: -Infinity,
  }))
  let served = sales,
    sent = received,
    completedAt = -Infinity
  const front = () => customers[served % count]

  front().potatoes = hills
  front().received = received
  const order = () => orderSize(served)
  function advance(now) {
    front().servedAt = completedAt = now
    served++
    front().potatoes = hills
    front().received = 0
    sent = 0
  }
  return {
    advance,
    // The farm has already recorded this delivery. Keep the buyer at the
    // counter for the throws without calling land() or paying again.
    confirmedBatch(now, count, complete) {
      const customer = front()
      const throws = Array.from({ length: count }, (_, i) => ({ customer, start: now + i * 0.12 }))
      if (complete && throws.length) advance(throws.at(-1).start + throwDuration)
      return throws
    },
    customers,
    hills,
    potatoes: hills,

    front,
    order,
    get sales() {
      return served
    },
    get remaining() {
      return order() - front().received
    },
    get completedAt() {
      return completedAt
    },
    // Reserve in-flight carrots so the last throw can't overfill a basket.
    send(now) {
      if (now - completedAt < queueDelay || sent >= order()) return false
      sent++
      return true
    },
    land(now) {
      const current = front()
      if (current.received >= sent) throw Error('Unexpected crop delivery')
      if (++current.received < order()) return 0
      const reward = (hills ? potatoPrice : price) * order()
      advance(now)
      return reward
    },
    bubble(now) {
      return now - completedAt < approachAt ? customers[(served - 1) % count] : front()
    },
    pose(customer, now) {
      const age = now - customer.servedAt
      if (age < leaveAt + exitTime) {
        // Leave along the opposite side of the road, clear of the incoming line.
        const u = clamp((age - leaveAt) / exitTime)
        if (riverside) {
          // A separate exit runs west along the bank, short of the bridge.
          const turn = clamp(u * 2.8)
          return {
            received: customer.received,
            x: customerSpot.x - 6.55 * u,
            z: customerSpot.z + 1.24 * turn * (2 - turn),
            angle: -1.02 + 0.39 * smooth(clamp(age / leaveAt)) - 0.94 * smooth(turn),
            hop: Math.abs(Math.sin(u * Math.PI * 8)),
            happy: Math.sin(Math.PI * clamp(age / leaveAt)),
            scale: smooth(clamp((1 - u) * 7)),
          }
        }
        const bend = clamp(u * 5)
        return {
          received: customer.received,
          x: customerSpot.x - 1.65 * Math.sin((bend * Math.PI) / 2) + 7.95 * u,
          z: customerSpot.z + 11.6 * u,
          angle: -1.02 + 0.58 * smooth(clamp(age / leaveAt)) + 1.05 * smooth(bend),
          hop: Math.abs(Math.sin(u * Math.PI * 11)),
          happy: Math.sin(Math.PI * clamp(age / leaveAt)),
        }
      }
      const rank = (customer.id - (served % count) + count) % count
      const u = clamp((now - completedAt - approachAt - rank * 0.055) / walkTime)
      const place = rank + 1 - smooth(u)
      if (riverside) {
        return {
          ...bankPose(place),
          received: rank === 0 ? customer.received : 0,
          hop: Math.abs(Math.sin(u * Math.PI * 3)),
          happy: 0,
          scale: smooth(clamp((age - leaveAt - exitTime) * 4)),
        }
      }
      return {
        received: rank === 0 ? customer.received : 0,
        x: customerSpot.x + place * 1.07,
        z: customerSpot.z + place * 1.63,
        angle: -1.02 - 0.48 * clamp(place) - 0.93 * Math.sin(Math.PI * u),
        hop: Math.abs(Math.sin(u * Math.PI * 3)),
        happy: 0,
      }
    },
  }
}
