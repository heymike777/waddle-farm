import { readSupply, migrateSupply } from './supply.js'
import { encodeOutfit, decodeWardrobe } from './outfits.js'
import { readTruck } from './truck.js'
import { migrateDeposit, helperSlot, costs, land } from './economy.js'
import { readPlots } from './work-sites.js'
import { rank, route, joinEstate, legacyFrontier, landCost } from './estate.js'
import {
  address,
  getProgramDerivedAddress,
  createTransactionMessage,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  appendTransactionMessageInstructions,
  compileTransaction,
  getTransactionEncoder,
  getTransactionDecoder,
} from '@solana/kit'
import { ed25519 } from '@noble/curves/ed25519.js'
import bs58 from 'bs58'
import { catalog, slots } from './catalog.js'
import { decodeShop, encodeShop, ruleBytes, skinIds, activeSkinIds, requiredIds } from './skin-store.js'

export const base = import.meta.env?.FRONTEND_RPC_URL || 'https://api.devnet.solana.com'
export const rollup = 'https://devnet-eu.magicblock.app'
export const program = '2s5yq8Yt8ow1G9Wy7wtmH6NeVJoNA1HcJLZDHjTxVnvW'
const delegation = 'DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh'
const system = '11111111111111111111111111111111'
const core = 'CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d'
const treasury = '8NZMiChYeGFhrZPSrVMacVXkgvMhK5RvAgQLBcZJUSLp'
const context = 'MagicContext1111111111111111111111111111111'
const magic = 'Magic11111111111111111111111111111111111111'
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const bytes = (data) => Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
const key = bs58.decode
const pda = async (tag, seeds = [], programAddress = program) =>
  (await getProgramDerivedAddress({ programAddress: address(programAddress), seeds: [tag, ...seeds] }))[0]
const config = { commitment: 'confirmed', encoding: 'base64' }
let id = 0
export async function rpc(url, method, ...params) {
  const res = await fetch(url, {
    method: 'POST',
    keepalive: url === rollup && method === 'sendTransaction',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
    signal: AbortSignal.timeout(12000),
  })
  if (!res.ok) throw Error('RPC ' + res.status)
  const { result, error } = await res.json()
  if (error) throw Error(error.message + ' ' + (error.data?.logs?.join(' ') || ''))
  return result
}
const info = async (url, k) => (await rpc(url, 'getAccountInfo', k, config)).value
const writable = (k) => ({ address: address(k), role: 1 })
const read = (k) => ({ address: address(k), role: 0 })
const ix = (payer, accounts, data) => ({
  programAddress: address(program),
  accounts: [{ address: address(payer), role: 3 }, ...accounts],
  data: Uint8Array.from(data),
})
export function sessionSigner(seed = ed25519.utils.randomSecretKey()) {
  const wallet = bs58.encode(ed25519.getPublicKey(seed))
  return {
    wallet,
    sign: async (wire) => {
      const tx = getTransactionDecoder().decode(wire)
      const signature = ed25519.sign(tx.messageBytes, seed)
      return getTransactionEncoder().encode({ ...tx, signatures: { [wallet]: signature } })
    },
  }
}
// The ER keeps hashes valid for about 6,000 blocks. Keep a recent one handy
// so the last sendTransaction can start during the pagehide event itself.
let recent
export async function warmRollup() {
  if (recent && Date.now() >= recent.at && Date.now() - recent.at < 5000) return recent.value
  const at = Date.now()
  const { value } = await rpc(rollup, 'getLatestBlockhash', { commitment: 'confirmed' })
  if (!recent || recent.at < at) recent = { at, value }
  return value
}
async function send(url, signer, instructions) {
  const value =
    url !== rollup
      ? (await rpc(url, 'getLatestBlockhash', { commitment: 'confirmed' })).value
      : recent && Date.now() >= recent.at && Date.now() - recent.at < 15000
        ? recent.value
        : await warmRollup()
  let msg = setTransactionMessageFeePayer(
    address(signer.wallet),
    createTransactionMessage({ version: 'legacy' }),
  )
  msg = setTransactionMessageLifetimeUsingBlockhash(
    { ...value, lastValidBlockHeight: BigInt(value.lastValidBlockHeight) },
    msg,
  )
  const tx = compileTransaction(appendTransactionMessageInstructions(instructions, msg))
  const wire = await signer.sign(getTransactionEncoder().encode(tx))
  const signed = getTransactionDecoder().decode(wire)
  if (!ed25519.verify(signed.signatures[signer.wallet], tx.messageBytes, key(signer.wallet)))
    throw Error('Signature mismatch')
  const signature = await rpc(url, 'sendTransaction', btoa(String.fromCharCode(...wire)), {
    encoding: 'base64',
    preflightCommitment: 'confirmed',
  })
  for (let n = 0; n < 45; n++) {
    await delay(url === rollup ? 120 : 650)
    const [status] = (await rpc(url, 'getSignatureStatuses', [signature])).value
    if (status?.err) throw Error('Transaction failed ' + JSON.stringify(status.err))
    if (status && status.confirmationStatus !== 'processed') return signature
  }
  throw Error('Confirmation timed out')
}

export const stageSize = 88
export const chapterSize = 486 + 8 * stageSize

export function readStage(data, offset = 0, zone) {
  const view = new DataView(data.buffer, data.byteOffset + offset, stageSize)
  const u32 = (n) => view.getUint32(n, true)
  const items = (offset, n) => Array.from(data.subarray(offset, offset + n))
  data = data.subarray(offset, offset + stageSize)
  const stock = items(20, 12)
  // The pens use the eight unused product bytes for worker clocks.
  const pen = zone === 2 || zone === 3
  if (pen) stock.fill(0, 4)
  return {
    coins: u32(0),
    sales: u32(4),
    units: u32(8),
    extra: u32(12),
    stageXp: u32(16),
    stock,
    ...(zone >= 4 ? { plotEnds: readPlots(data, zone, stock, u32(38)) } : {}),
    ...(pen ? { handTimes: [u32(24), u32(28)] } : {}),
    upgrades: items(32, 6).concat(Array(Math.max(0, (costs[zone]?.length ?? 6) - 6)).fill(0)),
    ready: Array.from({ length: 5 }, (_, i) => (zone === 9 && i === 1 ? 0 : u32(38 + 4 * i))),
    jobs: items(58, 4),
    delivered: items(62, 3),
    stalls: Array.from({ length: 4 }, (_, i) =>
      zone >= 4 && zone < 9 ? 0 : view.getUint16(65 + 2 * i, true),
    ),
    position: {
      x: view.getInt16(73, true) / 1000,
      z: view.getInt16(75, true) / 1000,
      at: Number(view.getBigInt64(77, true)),
    },
    site: data[85],
    mask: data[86],
    flags: data[87],
  }
}

export function decodeFarm(data, wallet) {
  const view = new DataView(data.buffer, data.byteOffset, data.length)
  const version = data[0]
  if (
    !(
      (version === 1 && data.length === 276) ||
      (version === 2 && data.length === 486) ||
      (version === 3 && data.length === chapterSize)
    ) ||
    bs58.encode(data.slice(1, 33)) !== wallet
  )
    throw Error('Invalid farm')
  const time = (i) => Number(view.getBigInt64(i, true))
  const active = version >= 2 ? data[475] : 0
  if (active > (version === 3 ? 9 : 1)) throw Error('Invalid location')
  function field(i) {
    const offset = i * 199
    const compact = data[offset + 273] === 70 && data[offset + 274] === 68 && data[offset + 275] === 49
    const handAt = compact ? time(offset + 165) : 0
    return {
      hand: handAt
        ? {
            x: view.getInt16(offset + 161, true) / 1000,
            z: view.getInt16(offset + 163, true) / 1000,
            at: handAt,
            cargo: data[offset + 173],
          }
        : undefined,
      coins: view.getUint32(offset + 77, true),
      sales: view.getUint32(offset + 81, true),
      received: data[offset + 85],
      inventory: data[offset + 86],
      worker: !!data[offset + 87],
      position: {
        x: view.getInt16(offset + 88, true) / 1000,
        z: view.getInt16(offset + 90, true) / 1000,
        at: time(offset + 92),
      },
      pickAt: time(offset + 100),
      throwAt: time(offset + 108),
      bag: compact ? data[offset + 156] : undefined,
      mixedSales: compact ? (i === 1 ? view.getUint32(offset + 157, true) : 0) : undefined,
      ready: Array.from({ length: 20 }, (_, j) =>
        compact
          ? Math.max(time(offset + 92), handAt) + view.getUint16(offset + 116 + j * 2, true)
          : time(offset + 116 + j * 8),
      ),
    }
  }
  const linked = version === 3 && data[273] === 70 && data[274] === 68 && data[275] === 49 && data[174] === 3
  const depots = Array.from({ length: 10 }, () => ({}))
  if (linked) {
    data = Uint8Array.from(data)
    readSupply(depots, data)
  }
  const fields = version >= 2 ? [field(0), field(1)] : [field(0)]
  if (version === 3) for (let i = 0; i < 8; i++) fields.push(readStage(data, 486 + i * stageSize, i + 2))
  const stars = version >= 2 ? [data[476], data[477], ...fields.slice(2).map((f) => f.mask)] : undefined
  const compact = fields[0].bag !== undefined
  const truck = version === 3 && compact && fields[1].bag !== undefined ? readTruck(view) : undefined
  const ledger = compact && [1, 2, 3].includes(data[174])
  if (compact) {
    fields[0].until = [view.getUint32(185, true)]
    if (version >= 2) fields[1].until = [view.getUint32(384, true)]
    if (version === 3) {
      // Packed into formerly reserved FD1 field bytes, leaving all v3 offsets intact.
      for (const [zone, offset] of [
        [5, 456],
        [6, 460],
        [8, 464],
        [9, 468],
      ]) {
        const f = fields[zone]
        if (zone === 6 && linked) {
          f.ovenQueue = Array.from(data.subarray(offset, offset + 3)).filter(Boolean)
        } else {
          f.feed = data[offset]
          f.stored = view.getUint16(offset + 1, true)
        }
        f.upgrades[6] = data[offset + 3] & 15
        f.upgrades[7] = data[offset + 3] >> 4
      }
      for (const [zone, offset] of [
        [4, 229],
        [5, 243],
        [6, 257],
        [7, 428],
        [9, 442],
      ]) {
        const f = fields[zone],
          j = helperSlot[zone]
        f.until = Array(costs[zone].length).fill(0)
        f.until[j] = view.getUint32(offset, true)
        f.upgrades[j] = Number(!!f.until[j])
        f.assistant = {
          at: view.getUint32(offset + 4, true),
          stock: Array.from({ length: 12 }, (_, k) => (data[offset + 8 + (k >> 1)] >> (4 * (k % 2))) & 15),
        }
      }
      // Matching Field.shifts slots, starting at profile byte 189.
      for (const [zone, slot, index, count] of [
        [2, 2, 0, 2],
        [3, 3, 2, 2],
        [8, 0, 4, 5],
      ]) {
        const ends = (fields[zone].until = Array(6).fill(0))
        for (let j = 0; j < count; j++) ends[slot + j] = view.getUint32(189 + 4 * (index + j), true)
      }
    }
  }
  let frontier = ledger ? data[175] : legacyFrontier(active, stars)
  let paid = ledger ? view.getUint16(176, true) : 0
  if (
    frontier < (linked ? rank(active) : active) ||
    frontier >= fields.length ||
    (paid &&
      (frontier + 1 >= fields.length ||
        paid >= (data[174] === 1 ? 4000 : linked ? landCost(route[frontier + 1]) : land[frontier + 1])))
  )
    throw Error('Invalid land ledger')
  if (ledger && data[174] === 1) {
    const p = { frontier, paid, fields }
    migrateDeposit(p)
    frontier = p.frontier
    paid = p.paid
  }
  if (linked)
    fields.forEach((f, i) => {
      f.depot = depots[i].depot
    })
  else if (version === 3) {
    const p = { fields, frontier, active, paid }
    migrateSupply(p)
    frontier = p.frontier
    paid = p.paid
  }
  if (version === 3) fields[8].doubleWheat = !!(fields[4].upgrades[1] || fields[6].upgrades[1])
  joinEstate(fields, active)
  return {
    version,
    active,
    fields,
    ...fields[active],
    stars,
    frontier,
    paid,
    xp: version >= 2 ? Number(view.getBigUint64(478, true)) : undefined,
    session: bs58.encode(data.slice(33, 65)),
    expires: time(65),
    rev: view.getUint32(73, true),
    wardrobe: decodeWardrobe(data),
    truck,
    checkpointRev: compact ? view.getUint32(178, true) : 0,
    checkpoints: compact ? data[182] : 0,
  }
}
export function encodeActions(actions) {
  const data = new Uint8Array(actions.length * 13)
  const view = new DataView(data.buffer)
  actions.forEach(({ type, plot, x, z, at, zone }, n) => {
    const i = n * 13
    data[i] =
      type === 'hand'
        ? 25 + zone * 21 + plot
        : type === 'give'
          ? 20
          : type === 'pad'
            ? plot > 3
              ? 63 + plot
              : 21 + plot
            : plot
    view.setInt16(i + 1, Math.round(x * 1000), true)
    view.setInt16(i + 3, Math.round(z * 1000), true)
    view.setBigInt64(i + 5, BigInt(at), true)
  })
  return data
}
export function encodeSupply(action) {
  const payload = new Uint8Array(action.inside ? 19 : 15)
  payload[0] = action.zone
  payload.set(encodeActions([{ ...action, plot: action.op }]), 1)
  payload[14] = action.id ?? 0
  if (action.inside) {
    const view = new DataView(payload.buffer)
    view.setInt16(15, Math.round(action.inside.x * 1000), true)
    view.setInt16(17, Math.round(action.inside.z * 1000), true)
  }
  return payload
}
export async function farmFor(wallet, endpoint = base, gameEndpoint = rollup) {
  const farm = await pda('farm', [key(wallet)])
  let confirmedRev = 0
  const account = async (url) => {
    const row = await info(url, farm)
    if (row?.owner !== program) return null
    return decodeFarm(bytes(row.data[0]), wallet)
  }
  async function waitFor(url, valid) {
    for (let i = 0; i < 45; i++) {
      const state = await account(url)
      if (state && valid(state)) return state
      await delay(550)
    }
    throw Error('Farm synchronization timed out')
  }
  async function open(session, owner, trial = false) {
    const row = await info(endpoint, farm)
    if (row && row.owner !== delegation && row.owner !== program && !(row.owner === system && !row.data[0]))
      throw Error('Invalid farm account')
    if ((!row || row.owner === system) && !trial) throw Error('First delivery required')
    const delegated = row?.owner === delegation
    if (delegated) {
      const snapshot = bytes(row.data[0])
      if (snapshot.length >= 276) confirmedRev = decodeFarm(snapshot, wallet).rev
      const state = await waitFor(gameEndpoint, () => true)
      if (state.session === session.wallet && state.expires > Date.now() + 5000) return state
    }
    if (!owner) return null
    if (owner.wallet !== wallet) throw Error('Wrong wallet')
    const extra = delegated
      ? []
      : [
          read(system),
          read(program),
          read(delegation),
          writable(await pda('buffer', [key(farm)])),
          writable(await pda('delegation', [key(farm)], delegation)),
          writable(await pda('delegation-metadata', [key(farm)], delegation)),
        ]
    await send(delegated ? gameEndpoint : endpoint, owner, [
      ix(wallet, [writable(farm), ...extra], [delegated ? 6 : 9, ...key(session.wallet)]),
    ])
    return waitFor(gameEndpoint, (s) => s.session === session.wallet)
  }
  async function update(session, rev, op, actions = []) {
    const seq = new Uint8Array(4)
    new DataView(seq.buffer).setUint32(0, rev, true)
    const accounts = [writable(farm)]
    if (op === 14) {
      for (const id of requiredIds(actions.character, actions.look)) {
        const asset = actions.proofs?.get(id)
        if (!asset) throw Error('Missing Core asset')
        accounts.push(read(asset))
      }
    }
    if (op === 3) accounts.push(writable(context), read(magic))
    if (op === 7 && (!Number.isInteger(actions) || actions < 0 || actions > 9))
      throw Error('Invalid destination')
    const payload =
      op === 16
        ? encodeSupply(actions)
        : op === 15
          ? [...encodeActions([{ ...actions, plot: 0 }]), actions.day & 255, actions.day >> 8]
          : op === 14
            ? encodeOutfit(actions)
            : op === 7
              ? [actions]
              : op === 10 || op === 11
                ? [
                    ...(op === 11 ? [actions.zone] : []),
                    ...encodeActions([{ ...actions, plot: actions.op }]),
                    actions.arg,
                  ]
                : encodeActions(op === 12 ? [actions] : actions)
    await send(gameEndpoint, session, [ix(session.wallet, accounts, [op, ...seq, ...payload])])
    return waitFor(op === 3 ? endpoint : gameEndpoint, (s) => s.rev === rev + 1)
  }
  async function checkpoint(session, rev) {
    const data = new Uint8Array(5)
    data[0] = 13
    new DataView(data.buffer).setUint32(1, rev, true)
    await send(gameEndpoint, session, [
      ix(session.wallet, [writable(farm), writable(context), read(magic)], data),
    ])
    // The ER receipt only acknowledges scheduling. Check the actual delegated
    // account on L1. Never replace the live game with that older snapshot.
    for (let n = 0; n < 18; n++) {
      await delay(800)
      const row = await info(endpoint, farm)
      if (!row || (row.owner !== delegation && row.owner !== program)) continue
      const data = bytes(row.data[0])
      if (data.length < 276) continue
      const snapshot = decodeFarm(data, wallet)
      if (snapshot.checkpointRev >= rev || (row.owner === program && snapshot.rev >= rev)) return snapshot
    }
    throw Error('Solana checkpoint pending')
  }
  return {
    farm,
    open,
    update,
    checkpoint,
    async committedTrucks() {
      const row = await info(endpoint, farm)
      if (row?.owner !== delegation && row?.owner !== program) return 0
      return decodeFarm(bytes(row.data[0]), wallet).truck?.completed ?? 0
    },
    get confirmedRev() {
      return confirmedRev
    },
  }
}

const skus = [
  'sprout',
  'beanie',
  'wizard',
  'crown',
  'ladybug',
  'jet',
  'reef',
  'shades',
  'hearts',
  'wings',
  'rainbow',
]
const items = slots.flatMap((slot) => catalog[slot]).filter((item) => item.price)
export async function storeFor(wallet, endpoint = base) {
  const collection = await pda('collection')
  const authority = await pda('authority')
  const configAddress = await pda('skins')
  async function settings() {
    const row = await info(endpoint, configAddress)
    if (!row) return null
    if (row.owner !== program) throw Error('Invalid store authority')
    return decodeShop(bytes(row.data[0]))
  }
  async function publish(owner, shop) {
    if (owner.wallet !== treasury) throw Error('Shop admin required')
    return send(endpoint, owner, [
      ix(wallet, [writable(configAddress), read(system)], [17, ...encodeShop(shop)]),
    ])
  }
  const assetAddress = (id, nonce = new Uint8Array(8)) =>
    pda('skin', [key(wallet), Uint8Array.of(skinIds.indexOf(id) + 2, ...nonce)])
  async function claimed(shop) {
    if (!shop) return []
    const rewards = activeSkinIds.filter((id) => shop.skins[id].trucks)
    if (!rewards.length) return []
    const { value } = await rpc(
      endpoint,
      'getMultipleAccounts',
      await Promise.all(rewards.map((id) => assetAddress(id))),
      { ...config, dataSlice: { offset: 0, length: 1 } },
    )
    return rewards.filter((id, i) => value[i]?.owner === core)
  }
  const common = [writable(collection), read(authority), read(core), read(system)]
  async function bootstrap(signer) {
    if (!(await info(endpoint, collection))) return send(endpoint, signer, [ix(wallet, common, [4])])
  }
  async function proofs() {
    // Core AssetV1 prefix, wallet owner, Collection update authority and its PDA.
    const prefix = Uint8Array.of(1, ...key(wallet), 2, ...key(collection))
    const rows = await rpc(endpoint, 'getProgramAccounts', core, {
      ...config,
      filters: [{ memcmp: { offset: 0, bytes: bs58.encode(prefix) } }],
    })
    const ids = new Map()
    for (const { account, pubkey } of rows) {
      const data = bytes(account.data[0])
      if (account.owner !== core || data.length < 74 || !prefix.every((v, i) => data[i] === v)) continue
      const view = new DataView(data.buffer)
      const offset = 70 + view.getUint32(66, true)
      if (offset + 4 > data.length) continue
      const end = offset + 4 + view.getUint32(offset, true)
      // Core serializes an optional u64 sequence after the URI.
      if (!pubkey || end >= data.length || data[end] > 1 || (data[end] === 1 && end + 9 > data.length))
        continue
      const uri = new TextDecoder().decode(data.slice(offset + 4, end))
      const match = [...items, ...catalog.characters.slice(1)].find(
        (item) =>
          uri === 'https://waddle.farm/nft/' + item.id + '.json' ||
          uri === 'https://waddle-farm.vercel.app/nft/' + item.id + '.json' ||
          uri === 'https://pocket-harvest-tau.vercel.app/nft/' + item.id + '.json',
      )
      if (match) ids.set(match.id, pubkey)
    }
    return ids
  }
  const owned = async () => [...(await proofs()).keys()]
  async function buyPack(signer, { id, price, feeWallet, items }) {
    if (signer.wallet !== wallet) throw Error('Wrong wallet')
    const nonce = crypto.getRandomValues(new Uint8Array(8))
    const assets = await Promise.all(items.map((entry) => assetAddress(entry.id, nonce)))
    const amount = new DataView(new ArrayBuffer(8))
    amount.setBigUint64(0, BigInt(price), true)
    const limit = new DataView(new ArrayBuffer(5))
    limit.setUint8(0, 2) // SetComputeUnitLimit for up to four Core mints.
    limit.setUint32(1, 600_000, true)
    return send(endpoint, signer, [
      {
        programAddress: address('ComputeBudget111111111111111111111111111111'),
        accounts: [],
        data: new Uint8Array(limit.buffer),
      },
      ix(
        wallet,
        [...common, writable(feeWallet), read(configAddress), ...assets.map(writable)],
        [19, id, ...nonce, ...new Uint8Array(amount.buffer)],
      ),
    ])
  }
  async function buy(signer, entries) {
    if (
      signer.wallet !== wallet ||
      !entries.length ||
      entries.length > 5 ||
      new Set(entries.map((e) => e.id)).size !== entries.length
    )
      throw Error('Invalid checkout')
    const instructions = []
    for (const entry of entries) {
      if (activeSkinIds.includes(entry.id)) {
        const rule = ruleBytes({ lamports: entry.price, trucks: entry.trucks })
        const nonce = entry.trucks ? new Uint8Array(8) : crypto.getRandomValues(new Uint8Array(8))
        const accounts = [
          ...common,
          writable(entry.feeWallet),
          writable(await assetAddress(entry.id, nonce)),
          read(configAddress),
        ]
        if (entry.trucks) accounts.push(read(await pda('farm', [key(wallet)])))
        instructions.push(ix(wallet, accounts, [18, skinIds.indexOf(entry.id) + 2, ...nonce, ...rule]))
        continue
      }
      const sku = skus.indexOf(entry.id)
      if (sku < 0) throw Error('Unknown item')
      const args = Uint8Array.of(sku, ...crypto.getRandomValues(new Uint8Array(8)))
      const asset = await pda('item', [key(wallet), args])
      instructions.push(ix(wallet, [...common, writable(treasury), writable(asset)], [5, ...args]))
    }
    return send(endpoint, signer, instructions)
  }
  return {
    collection,
    bootstrap,
    owned,
    buy,
    buyPack,
    proofs,
    settings,
    publish,
    claimed,
    configAddress,
    assetAddress,
  }
}

// Synchronize the countdown with the same sysvar as the on-chain instruction.
export async function rollupTime() {
  const { value } = await rpc(rollup, 'getAccountInfo', 'SysvarC1ock11111111111111111111111111111111', config)
  return Number(new DataView(bytes(value.data[0]).buffer).getBigInt64(32, true)) * 1000
}

// Live delegated farms, L1 checkpoints and signed-out farms can overlap.
// Validate the address before accepting a row from the shared delegation program.
export async function truckFarms(endpoint = base) {
  async function rows(url, owner) {
    const accounts = await rpc(url, 'getProgramAccounts', owner, {
      ...config,
      filters: [
        { dataSize: chapterSize },
        { memcmp: { offset: 273, bytes: bs58.encode(Uint8Array.of(70, 68, 49)) } },
      ],
      dataSlice: { offset: 0, length: 475 },
    })
    const farms = []
    for (const { pubkey, account } of accounts) {
      const data = bytes(account.data[0])
      if (
        account.owner !== owner ||
        data.length < 475 ||
        data[0] !== 3 ||
        data[472] !== 70 ||
        data[473] !== 68 ||
        data[474] !== 49
      )
        continue
      const ownerBytes = data.slice(1, 33)
      if ((await pda('farm', [ownerBytes])) !== pubkey) continue
      const view = new DataView(data.buffer)
      farms.push({ wallet: bs58.encode(ownerBytes), rev: view.getUint32(73, true), truck: readTruck(view) })
    }
    return farms
  }
  const sources = await Promise.allSettled([
    rows(rollup, program),
    rows(endpoint, delegation),
    rows(endpoint, program),
  ])
  const farms = sources.flatMap((s) => (s.status === 'fulfilled' ? s.value : []))
  return { farms, partial: sources.some((s) => s.status === 'rejected') }
}
