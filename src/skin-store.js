import bs58 from 'bs58'
import { heroes } from './outfits.js'
import { catalog, slots } from './catalog.js'

export const skinIds = heroes.slice(1)
export function ruleBytes({ lamports, trucks = 0 }) {
  if (
    !Number.isSafeInteger(lamports) ||
    lamports < 0 ||
    lamports > 1e12 ||
    !Number.isInteger(trucks) ||
    trucks < 0 ||
    trucks > 65535 ||
    (lamports === 0) === (trucks === 0)
  )
    throw Error('Choose a positive lamport price or a truck milestone')
  const view = new DataView(new ArrayBuffer(10))
  view.setBigUint64(0, BigInt(lamports), true)
  view.setUint16(8, trucks, true)
  return new Uint8Array(view.buffer)
}
export function encodeShop({ feeWallet, skins }) {
  const wallet = bs58.decode(feeWallet)
  if (wallet.length !== 32 || !wallet.some(Boolean) || Object.keys(skins).length !== skinIds.length)
    throw Error('Invalid skin shop')
  return Uint8Array.of(
    ...new TextEncoder().encode('SK01'),
    ...wallet,
    ...skinIds.flatMap((id) => [...ruleBytes(skins[id])]),
  )
}
export function decodeShop(data) {
  if (data.length !== 36 + 10 * skinIds.length || new TextDecoder().decode(data.slice(0, 4)) !== 'SK01')
    throw Error('Unknown shop version')
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const skins = Object.fromEntries(
    skinIds.map((id, i) => {
      const lamports = Number(view.getBigUint64(36 + i * 10, true)),
        trucks = view.getUint16(44 + i * 10, true)
      return [id, { lamports, trucks }]
    }),
  )
  const shop = { feeWallet: bs58.encode(data.subarray(4, 36)), skins }
  encodeShop(shop)
  return shop
}
export function requiredIds(character, look) {
  if (!heroes.includes(character)) throw Error('Invalid character')
  const ids = character === 'duck' ? [] : [character]
  for (const slot of slots) {
    const item = catalog[slot].find((e) => e.id === look[slot])
    if (!item) throw Error('Invalid accessory')
    if (item.price) ids.push(item.id)
  }
  return ids
}
