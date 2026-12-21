import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalog, slots } from './src/catalog.js'
import { decodeFarm, encodeActions, encodeSupply, sessionSigner, storeFor } from './src/chain.js'
import bs58 from 'bs58'

test('Borsh farm snapshots validate owner, discriminator and size', () => {
  const { wallet } = sessionSigner()
  const row = Buffer.alloc(276)
  row[0] = 1
  row.set(bs58.decode(wallet), 1)
  row.writeUInt32LE(1234, 77)
  row[87] = 1
  row.writeInt16LE(-1500, 88)
  row.writeBigInt64LE(1234567890123n, 268)
  const state = decodeFarm(row, wallet)
  assert.equal(state.coins, 1234)
  assert.ok(state.worker)
  assert.equal(state.position.x, -1.5)
  assert.equal(state.ready[19], 1234567890123)
  assert.throws(() => decodeFarm(row, sessionSigner().wallet))
  assert.throws(() => decodeFarm(row.subarray(0, 275), wallet))
  row[0] = 2
  assert.throws(() => decodeFarm(row, wallet))
})
test('harvest and market actions are fixed little endian records', () => {
  const at = 1234567890123
  const data = Buffer.from(
    encodeActions([
      { type: 'pick', plot: 19, x: -2.333, z: -4.41, at },
      { type: 'give', x: 1.16, z: 4.74, at: at + 2100 },
    ]),
  )
  assert.equal(data.length, 26)
  assert.equal(data[0], 19)
  assert.equal(data.readInt16LE(1), -2333)
  assert.equal(data.readBigInt64LE(5), BigInt(at))
  assert.equal(data[13], 20)
  assert.equal(data.readInt16LE(16), 4740)
})
test('all paid items have metadata, matching on-chain prices and images', () => {
  const program = readFileSync('program/src/lib.rs', 'utf8')
  for (const entry of slots.flatMap((slot) => catalog[slot]).filter((item) => item.price)) {
    const file = 'public/nft/' + entry.id
    const json = JSON.parse(readFileSync(file + '.json'))
    assert.equal(json.name, entry.name)
    assert.ok(json.image.endsWith('/nft/' + entry.id + '.png'))
    assert.equal(readFileSync(file + '.png').readUInt32BE(0), 0x89504e47)
    assert.ok(program.includes('("' + entry.id + '", "' + entry.name + '", ' + entry.price / 1e6 + ')'))
  }
})
test('Core ownership requires correct program, owner, collection and URI', async (t) => {
  const { wallet } = sessionSigner()
  const store = await storeFor(wallet)
  const path = Buffer.from('https://pocket-harvest-tau.vercel.app/nft/crown.json')
  const raw = Buffer.concat([
    Buffer.of(1),
    bs58.decode(wallet),
    Buffer.of(2),
    bs58.decode(store.collection),
    Buffer.alloc(8),
    path,
    Buffer.of(0),
  ])
  raw.writeUInt32LE(path.length, 70)
  let owner = 'CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d'
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      result: [
        { pubkey: sessionSigner().wallet, account: { owner, data: [raw.toString('base64'), 'base64'] } },
      ],
    }),
  )
  assert.deepEqual(await store.owned(), ['crown'])
  for (const offset of [0, 1, 33, 34, 75, raw.length - 1]) {
    raw[offset] ^= 1
    assert.deepEqual(await store.owned(), [])
    raw[offset] ^= 1
  }
  for (const host of ['waddle-farm.vercel.app', 'waddle.farm']) {
    const current = Buffer.from('https://' + host + '/nft/crown.json')
    raw.writeUInt32LE(current.length, 70)
    current.copy(raw, 74)
    raw[74 + current.length] = 0
    assert.deepEqual(await store.owned(), ['crown'])
  }
  owner = wallet
  assert.deepEqual(await store.owned(), [])
})
test('Adventure profile exposes the active field and preserves Valley when traveling', () => {
  const { wallet } = sessionSigner()
  const row = Buffer.alloc(486)
  row[0] = 2
  row.set(bs58.decode(wallet), 1)
  row.writeUInt32LE(172, 77)
  row.writeUInt32LE(14, 81)
  row[87] = 1
  row.writeUInt32LE(32, 276)
  row.writeUInt32LE(2, 280)
  row.writeBigInt64LE(1234567890123n, 467)
  row[475] = 1
  row[476] = 3
  row.writeBigUInt64LE(721n, 478)
  const state = decodeFarm(row, wallet)
  assert.equal(state.active, 1)
  assert.equal(state.coins, 204)
  assert.equal(state.fields[0].coins, 0)
  assert.equal(state.bag, 3)
  assert.equal(state.sales, 2)
  assert.equal(state.worker, false)
  assert.equal(state.fields[0].worker, true)
  assert.equal(state.ready[19], 1234567890123)
  assert.deepEqual(state.stars, [3, 0])
  assert.equal(state.xp, 721)
  row[475] = 2
  assert.throws(() => decodeFarm(row, wallet))
})

test('FD1 fields restore shared bag, legacy sale cutoff and relative regrowth without resizing', () => {
  const { wallet } = sessionSigner()
  const row = Buffer.alloc(486)
  row[0] = 2
  row.set(bs58.decode(wallet), 1)
  row[475] = 1
  row.write('FD1', 273)
  row.write('FD1', 472)
  row[156] = 2
  row.writeBigInt64LE(123456n, 291)
  row.writeUInt16LE(4545, 315 + 19 * 2)
  row.writeUInt32LE(13, 280)
  row.writeUInt32LE(10, 356)
  const s = decodeFarm(row, wallet)
  assert.equal(s.bag, 2)
  assert.equal(s.ready[19], 128001)
  assert.equal(s.mixedSales, 10)
  assert.equal(encodeActions([{ type: 'pad', plot: 2, x: 13.45, z: -0.66, at: 123456 }])[0], 23)
})

test('farmhand snapshots keep the player clock and encode a specific garden', () => {
  const { wallet } = sessionSigner()
  const row = Buffer.alloc(486)
  row[0] = 2
  row.set(bs58.decode(wallet), 1)
  row.write('FD1', 472)
  row.writeBigInt64LE(123456n, 291)
  row.writeInt16LE(-2300, 360)
  row.writeInt16LE(-4600, 362)
  row.writeBigInt64LE(124456n, 364)
  row[372] = 3
  row.writeUInt16LE(3000, 315)
  const field = decodeFarm(row, wallet).fields[1]
  assert.deepEqual(field.hand, { x: -2.3, z: -4.6, at: 124456, cargo: 3 })
  assert.equal(field.position.at, 123456)
  assert.equal(field.ready[0], 127456)
  for (const [zone, plot, expected] of [
    [0, 0, 25],
    [0, 20, 45],
    [1, 0, 46],
    [1, 20, 66],
  ])
    assert.equal(encodeActions([{ type: 'hand', zone, plot, ...field.hand }])[0], expected)
})

test('v3 reads the original route once, then respects only confirmed land deposits', () => {
  const { wallet } = sessionSigner()
  const data = Buffer.alloc(1190)
  data[0] = 3
  data.set(bs58.decode(wallet), 1)
  data[476] = data[477] = data[486 + 86] = 1
  data[174] = 1 // part of an old absolute timer, unless FD1 is set
  assert.equal(decodeFarm(data, wallet).frontier, 4)
  data.write('FD1', 273)
  data[175] = 1
  data.writeUInt16LE(3245, 176)
  const state = decodeFarm(data, wallet)
  assert.equal(state.frontier, 3)
  assert.equal(state.paid, 0)
  assert.equal(state.coins, 2045)
  data[475] = 2
  assert.throws(() => decodeFarm(data, wallet))
})

test('FD1 decodes eleven independent shift deadlines without changing account size', () => {
  const { wallet } = sessionSigner()
  const data = Buffer.alloc(1190)
  data[0] = 3
  data.set(bs58.decode(wallet), 1)
  data.write('FD1', 273)
  data.write('FD1', 472)
  data[174] = 2
  data[175] = 9
  data.writeUInt32LE(99, 185)
  data.writeUInt32LE(100, 384)
  for (let j = 0; j < 9; j++) data.writeUInt32LE(101 + j, 189 + j * 4)
  const { fields } = decodeFarm(data, wallet)
  assert.deepEqual(
    [
      fields[0].until[0],
      fields[1].until[0],
      ...fields[2].until.slice(2, 4),
      ...fields[3].until.slice(3, 5),
      ...fields[8].until.slice(0, 5),
    ],
    Array.from({ length: 11 }, (_, j) => 99 + j),
  )
})

test('linked farm wire layout restores stocks, flags and a loaded cart without touching crops or orders', () => {
  const { wallet } = sessionSigner()
  const row = Buffer.alloc(1190)
  row[0] = 3
  row.set(bs58.decode(wallet), 1)
  row.write('FD1', 273)
  row.write('FD1', 472)
  row[174] = 3
  row[175] = 3
  row[475] = 2
  row[486 + 12] = 14 // carrot depot
  row[486 + 14] = 7 // eggs
  row[486 + 15] = 12 // incoming grain
  row.writeUInt32LE(1900000010, 486 + 42) // active coop timer
  row.writeUInt16LE(33, 486 + 65)
  const packed = Buffer.alloc(144)
  packed[0] = 14
  packed[2] = 7
  packed[3] = 12
  packed[23] = 0x19 // level 1, cart 2, reserve 10
  packed.writeUInt32LE(1900000600, 31)
  packed.writeUInt32LE(1900000006, 35)
  packed[40] = 5
  packed[91] = 1
  packed.writeUInt32LE(1900000610, 92)
  packed.writeUInt32LE(1900000016, 96)
  packed[101] = 3
  let at = 0
  const { depots, secondRoutes } = JSON.parse(readFileSync(new URL('./src/economy.json', import.meta.url)))
  for (const [zone, start, n] of [...depots, ...secondRoutes]) {
    row.set(packed.subarray(at, at + n), 486 + (zone - 2) * 88 + start)
    at += n
  }
  assert.equal(at, 144)
  const wheatTimer = 486 + 6 * 88 + 54
  row.writeUInt32LE(1900000000, wheatTimer)
  const before = Buffer.from(row)
  const s = decodeFarm(row, wallet)
  assert.equal(s.fields[0].depot.stock[1], 14)
  assert.equal(s.depot.stock[2], 7)
  assert.equal(s.depot.stock[0], 12)
  assert.deepEqual([s.depot.level, s.depot.cart, s.depot.policy], [1, 2, 1])
  assert.deepEqual([s.depot.until, s.depot.arrival, s.depot.load], [1900000600, 1900000006, 5])
  assert.deepEqual(s.depot.second, {
    until: 1900000610,
    arrival: 1900000016,
    id: 0,
    load: 3,
  })
  assert.equal(s.extra, 0)
  assert.equal(s.ready[1], 1900000010)
  assert.equal(s.stalls[0], 33)
  assert.deepEqual(row, before)
  assert.equal(s.fields[8].depot.level, 1)
  assert.equal(s.fields[3].depot.stock[13], 0)
  assert.equal(s.fields[6].depot.stock[9], 0)
  let offset = 0
  for (const [zone, start, n] of depots) {
    if (offset <= 91 && 91 < offset + n) row[486 + (zone - 2) * 88 + start + 91 - offset] = 2
    offset += n
  }
  row.set([1, 2, 3, 4], wheatTimer)
  const upgraded = decodeFarm(row, wallet)
  assert.deepEqual(upgraded.fields[6].depot.stock.slice(7, 10), [1, 2, 3])
  assert.equal(upgraded.fields[3].depot.stock[13], 4)
  assert.deepEqual(upgraded.depot.second, s.depot.second)
})

test('warehouse actions append indoor millimeters without changing delivery payloads', () => {
  const action = { zone: 2, op: 18, id: 10, at: 1900000000000, x: 5.12, z: -4.67 }
  const wire = Buffer.from(encodeSupply({ ...action, inside: { x: -2.48, z: -31.5 } }))
  assert.equal(wire.length, 19)
  assert.deepEqual(wire.subarray(0, 15), Buffer.from(encodeSupply(action)))
  assert.deepEqual([wire[0], wire[1], wire[14]], [2, 18, 10])
  assert.equal(wire.readBigInt64LE(6), BigInt(action.at))
  assert.deepEqual(
    [2, 4, 15, 17].map((k) => wire.readInt16LE(k)),
    [5120, -4670, -2480, -31500],
  )
})

test('Honeybread reads the three pending batches without overwriting retired barn upgrades', () => {
  const { wallet } = sessionSigner()
  const row = Buffer.alloc(1190)
  row[0] = 3
  row.set(bs58.decode(wallet), 1)
  row.write('FD1', 273)
  row.write('FD1', 472)
  row[174] = 3
  row[175] = 9
  row[475] = 6
  row.set([23, 9, 6, 0x12], 460)
  row.set([10, 5, 9, 0x61], 486 + 4 * 88 + 58)
  const state = decodeFarm(row, wallet)
  assert.deepEqual(state.ovenQueue, [23, 9, 6])
  assert.deepEqual(state.jobs, [10, 5, 9, 0x61])
  assert.deepEqual(state.upgrades.slice(6, 8), [2, 1])
})
