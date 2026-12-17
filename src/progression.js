import { soldCarrots } from './market.js'
import { capacityFor } from './rules.js'

// A view of settled sales. Spending coins or reconnecting cannot change past deliveries.
export function adventure(sales, worker, offline = false) {
  const sold = soldCarrots(sales)
  const goals = [
    { label: 'Sell 50 carrots', value: sold, target: 50 },
    offline
      ? { label: 'Reach bag capacity 10', value: capacityFor(sales), target: 10 }
      : {
          label: 'Hire help & upgrade your bag',
          value: Number(worker) + Number(capacityFor(sales) > 4),
          target: 2,
        },
    { label: 'Serve 20 rabbits', value: sales, target: 20 },
  ]
  const stars = goals.filter((g) => g.value >= g.target).length
  return { sold, goals, stars, complete: sold >= 50, xp: sold + 10 * sales + 250 * stars }
}

export const practiceSeconds = 180
const weekMs = 7 * 86400000
const monday = Date.UTC(1970, 0, 5)
export function challenge(now) {
  const week = Math.floor((now - monday) / weekMs)
  const bonusEvery = 3 + (week % 3)
  return { week, bonusEvery, ends: monday + (week + 1) * weekMs }
}

export function practicePoints(sales, bonusEvery) {
  return soldCarrots(sales) + 10 * sales + 25 * Math.floor(sales / bonusEvery)
}

export function formatTime(seconds) {
  const n = Math.max(0, Math.ceil(seconds))
  return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0')
}
