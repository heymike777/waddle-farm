export const valleyNames = { stitches: 'Stitches', oracle: 'Oracle', sol: 'Sol', blaze: 'Blaze' }

// Item IDs are shared across characters. Only the equipped slots belong to a hero.
// Devnet prices are integer lamports. Keep in sync with ITEMS in the program.
function item(id, name, price = 0, rarity = 'Common') {
  return { id, name, price, rarity }
}
const none = item('none', 'None')
export const catalog = {
  characters: [
    { ...item('duck', 'Duckling'), collection: 'Farm Friends' },
    { ...item('bonk', 'BONK Dog'), collection: 'Farm Friends' },
    { ...item('jupiter', 'Jupiter Cat'), collection: 'Farm Friends' },
    { ...item('pudgy-blue', 'Pudgy Blue'), collection: 'Pudgy Penguins' },
    { ...item('pudgy-pink', 'Pudgy Pink'), collection: 'Pudgy Penguins' },
    { ...item('pengu', 'PENGU'), collection: 'Pudgy Penguins' },
    ...Object.entries(valleyNames).map(([id, name]) => ({
      ...item(id, name),
      collection: 'Danger Valley Ducks',
    })),
    { ...item('phantom', 'Phantom'), collection: 'Solana' },
    { ...item('popcat', 'POPCAT'), collection: 'Solana' },
    { ...item('solana', 'Solana'), collection: 'Solana' },
    { ...item('helius', 'Helius'), collection: 'Solana' },
    { ...item('magicblock', 'MagicBlock'), collection: 'Solana' },
    { ...item('orca', 'Orca'), collection: 'Solana' },
    { ...item('raydium', 'Raydium'), collection: 'Solana' },
    { ...item('ecosystem-call', 'Eno · Ecosystem Call'), shortName: 'Eno', collection: 'Solana' },
    { ...item('simon', 'Simon · Ecosystem Call'), shortName: 'Simon', collection: 'Solana' },
    { ...item('claynosaurz', 'Claynosaurz'), collection: 'Solana' },
    { ...item('dogwifhat', 'dogwifhat'), collection: 'Solana' },
    { ...item('kumeka-team', 'Kumeka Team'), collection: 'Solana' },
    { ...item('superteam', 'Superteam'), collection: 'Solana' },
    { ...item('honey-bear', 'Okay Bears'), collection: 'Solana' },
    { ...item('banana-scout', 'SMB'), collection: 'Solana' },
    { ...item('meteora', 'Meteora'), collection: 'Solana' },
    { ...item('loader', 'Loader'), collection: 'Farm Friends' },
  ],
  hats: [
    none,
    item('straw', 'Straw Hat'),
    item('sprout', 'Sprout Cap', 1_000_000, 'Uncommon'),
    item('beanie', 'Snow Puff', 2_000_000, 'Rare'),
    item('wizard', 'Stardust', 4_000_000, 'Epic'),
    item('crown', 'Royal Gold', 8_000_000, 'Legendary'),
  ],
  backpacks: [
    none,
    item('crate', 'Farm Crate'),
    item('exchange', 'Backpack Exchange'),
    item('orbit', 'Orbit Pack'),
    item('ladybug', 'Ladybug', 1_000_000, 'Uncommon'),
    item('jet', 'Jetpack', 4_000_000, 'Epic'),
    item('reef', 'Mini Reef', 8_000_000, 'Legendary'),
  ],
  glasses: [
    none,
    item('round', 'Bookworm'),
    item('shades', 'Cool Blue', 2_000_000, 'Rare'),
    item('hearts', 'Lovebug', 4_000_000, 'Epic'),
  ],
  effects: [
    none,
    item('spark', 'Starshine'),
    item('wings', 'Butterflies', 2_000_000, 'Rare'),
    item('rainbow', 'Rainbow', 10_000_000, 'Mythic'),
  ],
}
export const slots = Object.keys(catalog).filter((key) => key !== 'characters')
