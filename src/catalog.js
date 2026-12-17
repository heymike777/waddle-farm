export const valleyNames = { stitches: 'Stitches', oracle: 'Oracle', sol: 'Sol', blaze: 'Blaze' }

// Item IDs are shared across characters. Only the equipped slots belong to a hero.
function item(id, name, price = 0, rarity = 'Common') {
  return { id, name, price, rarity }
}
const none = item('none', 'None')
export const catalog = {
  characters: [
    item('duck', 'Duckling'),
    item('bonk', 'BONK Dog'),
    item('jupiter', 'Jupiter Cat'),
    ...Object.entries(valleyNames).map(([id, name]) => ({
      ...item(id, name),
      collection: 'Danger Valley Ducks',
    })),
  ],
  hats: [
    none,
    item('straw', 'Straw Hat'),
    item('sprout', 'Sprout Cap', 8, 'Uncommon'),
    item('beanie', 'Snow Puff', 16, 'Rare'),
    item('wizard', 'Stardust', 32, 'Epic'),
    item('crown', 'Royal Gold', 64, 'Legendary'),
  ],
  backpacks: [
    none,
    item('crate', 'Farm Crate'),
    item('exchange', 'Backpack Exchange'),
    item('orbit', 'Orbit Pack'),
    item('ladybug', 'Ladybug', 12, 'Uncommon'),
    item('jet', 'Jetpack', 32, 'Epic'),
    item('reef', 'Mini Reef', 60, 'Legendary'),
  ],
  glasses: [
    none,
    item('round', 'Bookworm'),
    item('shades', 'Cool Blue', 12, 'Rare'),
    item('hearts', 'Lovebug', 24, 'Epic'),
  ],
  effects: [
    none,
    item('spark', 'Starshine'),
    item('wings', 'Butterflies', 20, 'Rare'),
    item('rainbow', 'Rainbow', 80, 'Mythic'),
  ],
}
export const slots = Object.keys(catalog).filter((key) => key !== 'characters')
