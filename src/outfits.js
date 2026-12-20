// Append only. These 1-based wire IDs must survive changes in catalog display order.
// See Farm::equip. Both formats reserve zero for an unset outfit.
export const heroes = [
  'duck',
  'bonk',
  'jupiter',
  'stitches',
  'oracle',
  'sol',
  'blaze',
  'pudgy-blue',
  'pudgy-pink',
  'phantom',
  'popcat',
  'solana',
  'helius',
  'magicblock',
  'orca',
  'raydium',
  'ecosystem-call',
  'claynosaurz',
  'dogwifhat',
  'kumeka-team',
  'superteam',
  'simon',
  'honey-bear', // Okay Bears retains the original local save key and wire ID 23.
  'banana-scout', // SMB keeps the original outfit key and wire ID 24.
  'pengu',
  'meteora',
  'loader',
]
const items = {
  hats: ['none', 'straw', 'sprout', 'beanie', 'wizard', 'crown'],
  backpacks: ['none', 'crate', 'exchange', 'orbit', 'ladybug', 'jet', 'reef'],
  glasses: ['none', 'round', 'shades', 'hearts'],
  effects: ['none', 'spark', 'wings', 'rainbow'],
}
export function encodeOutfit({ character, look }) {
  const ids = [
    heroes.indexOf(character),
    ...Object.entries(items).map(([slot, list]) => list.indexOf(look[slot])),
  ]
  if (ids.includes(-1)) throw Error('Unknown outfit')
  return ids.map((id) => id + 1)
}

export function decodeWardrobe(bytes) {
  const character = heroes[bytes[427] - 1]
  const compact = bytes[426] === 50 // WD2
  if (
    !character ||
    bytes[472] !== 70 ||
    bytes[473] !== 68 ||
    bytes[474] !== 49 ||
    bytes[424] !== 87 ||
    bytes[425] !== 68 ||
    (!compact && (bytes[426] !== 49 || bytes[427] > 18))
  )
    return
  const looks = {}
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  for (const [index, hero] of heroes.entries()) {
    if (!compact && index >= 18) break
    const packed = compact
      ? (view.getUint32(388 + 4 * Math.floor(index / 3), true) >>> (10 * (index % 3))) & 1023
      : view.getUint16(388 + 2 * index, true)
    if (!packed) continue
    const ids = compact
      ? [packed & 7, (packed >> 3) & 7, 1 + ((packed >> 6) & 3), 1 + (packed >> 8)]
      : [packed & 15, (packed >> 4) & 15, (packed >> 8) & 15, packed >> 12]
    const look = {}
    for (const [i, [slot, list]] of Object.entries(items).entries()) {
      const id = ids[i]
      if (list[id - 1]) look[slot] = list[id - 1]
    }
    looks[hero] = look
  }
  return { character, looks }
}
