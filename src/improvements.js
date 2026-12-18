import { isHire, shiftLabel, henSlot, cowSlot, helperSlot } from './economy.js'
import { upgrades, markets, prime, sites, workers, storagePad } from './chapter.js'
import { cycleSeconds, flockSize, penPlots } from './coop.js'

// Describe one level from the pre-purchase state. A receipt uses the same
// comparison as its preview, only after the wallet confirms the upgrade.
export function improvement(i, j, s) {
  const level = s.upgrades[j] ?? 0
  if (helperSlot[i] === j)
    return [
      upgrades[i][j][0] + ' hired',
      shiftLabel + (i === 7 ? ' · Harvest, process & sell' : ' · Uses depot supplies'),
    ]
  if (i >= 4 && henSlot[i] >= 0 && j >= henSlot[i] && j < henSlot[i] + 3) {
    const h = henSlot[i]
    return improvement(2, [0, 1, 4][j - h], {
      upgrades: [s.upgrades[h], s.upgrades[h + 1], 0, 0, s.upgrades[h + 2]],
    })
  }
  if (i !== 5 && cowSlot[i] >= 0 && j >= cowSlot[i] && j < cowSlot[i] + 3)
    return improvement(5, j - cowSlot[i], { upgrades: s.upgrades.slice(cowSlot[i], cowSlot[i] + 3) })
  if (isHire(i, j)) {
    const name = i === 8 ? workers[j] : j === i ? 'Feed keeper' : i === 2 ? 'Egg seller' : 'Wool seller'
    return [name + ' hired', shiftLabel + ' · Real time · No auto-renewal']
  }
  const increase = (n) => n + ' → ' + (n + 1)
  const faster = (seconds) => seconds + 's → ' + (seconds - 1) + 's'
  if (i === 2 || i === 3) {
    const hens = i === 2
    if (storagePad(i, j)) {
      if (level) return ['Big basket built', hens ? 'Room for 600 extra eggs' : '48 → 600 wool']
      return hens ? ['New nests built', '3 → 6 egg nests'] : ['Shelves added', '16 → 48 wool']
    }
    const n = flockSize(s, i)
    const time = faster(cycleSeconds(s, i))
    if (j === 0)
      return hens
        ? ['Hen added', increase(n) + ' hens · up to ' + (n + 1) + ' eggs per cycle']
        : ['Sheep added', increase(n) + ' sheep · ' + (n + 1) + ' wool per bundle']
    if (hens) return ['Faster feeding', 'Egg cycle · ' + time]
    if (j === 1)
      return [
        'Pasture expanded',
        penPlots(s, i).length + ' → ' + (penPlots(s, i).length + 2) + ' plots · ' + time,
      ]
    return ['Sharper shears', 'Wool cycle · ' + time]
  }
  if ((i === 4 || i === 6) && j === 1) return ['Wheat upgraded', '1 → 2 wheat per plant']
  if (i === 4) return ['Second mill built', 'Up to 2 sacks of flour every 5s']
  if (i === 5 && j === 2)
    return ['Cow added', 3 + s.upgrades[0] + ' → ' + (6 + s.upgrades[0]) + ' milk per batch']
  if (i === 5)
    return j === 0
      ? ['Dairy barn expanded', increase(3 + level + 3 * s.upgrades[2]) + ' milk per batch']
      : ['Faster milking', 'Milk cycle · ' + faster(7 - level)]
  if (i === 6) return ['Faster oven', 'All recipes −1s · Bread ' + faster(5 - level)]
  if (i === 7)
    return [
      sites[j] + ' hive',
      increase(1 + s.upgrades.slice(0, 6).reduce((n, k) => n + k, 0)) +
        ' honey per batch' +
        (prime.includes(j) ? ' · −2s' : ''),
    ]
  return [markets[j] + ' stall', 'Sales bonus · +' + 25 * level + '% → +' + 25 * (level + 1) + '%']
}
