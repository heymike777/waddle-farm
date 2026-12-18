// Append only. These 1-based wire IDs must survive changes in catalog display order.
// See Farm::equip. Two bytes per character, zero means no saved look.
const heroes = [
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
  if (
    !character ||
    bytes[472] !== 70 ||
    bytes[473] !== 68 ||
    bytes[474] !== 49 ||
    bytes[424] !== 87 ||
    bytes[425] !== 68 ||
    bytes[426] !== 49
  )
    return
  const looks = {}
  for (const [index, hero] of heroes.entries()) {
    const start = 388 + 2 * index
    const packed = bytes[start] | (bytes[start + 1] << 8)
    if (!packed) continue
    const look = {}
    for (const [i, [slot, list]] of Object.entries(items).entries()) {
      const id = (packed >> (4 * i)) & 15
      if (list[id - 1]) look[slot] = list[id - 1]
    }
    looks[hero] = look
  }
  return { character, looks }
}
