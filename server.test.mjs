import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createClient } from '@libsql/client'
import { ed25519 } from '@noble/curves/ed25519.js'
import bs58 from 'bs58'
import { game } from './server/game.js'
import { advance, newFarm, verifyTrial, InvalidAction } from './server/economy.js'
import { plotAt, sale, capacityFor } from './src/rules.js'

const give = (at) => ({ type: 'give', at, ...sale })
const pick = (at, plot) => ({ type: 'pick', at, plot, ...plotAt(plot) })
const demo = (now) => [900, 700, 500, 300].map((age) => give(now - age))

test('The trial requires a reachable stall and exactly four spaced deliveries', () => {
  assert.equal(verifyTrial(0, demo(3000), 3000), 16)
  assert.equal(verifyTrial(0, [give(1000), ...demo(60000).slice(1)], 60000), 16)
  for (const actions of [
    demo(3000).slice(1),
    demo(3000).fill(give(2000)),
    demo(1000),
    demo(4000),
    [pick(900, 1), ...demo(3000).slice(1)],
  ])
    assert.throws(() => verifyTrial(0, actions, 3000), InvalidAction)
})

test('The server prices the harvest and enforces distance, time, capacity and regrowth', () => {
  const state = newFarm(0)
  const reject = (...actions) =>
    assert.throws(() => advance(structuredClone(state), actions, 4000), InvalidAction)
  reject(give(1000))
  reject(pick(100, 0))
  reject(pick(5000, 0))
  reject({ ...pick(2000, 1), x: NaN })
  reject({ ...pick(2000, 1), plot: 20 })
  reject({ ...pick(2000, 1), ...sale })
  reject(pick(2000, 1), pick(2300, 1))
  reject(pick(2000, 1), pick(2090, 2))
  reject(...[0, 1, 2, 3, 7].map((p, i) => pick(2300 + i * 250, p)))
  reject({ type: 'coins', amount: 1000 })
  advance(state, [pick(2100, 1), pick(2400, 2)], 2500)
  reject(give(2450))
  advance(state, [give(4500)], 4500)
  assert.equal(state.profile.coins, 16)
  advance(state, [{ ...give(4700), price: 101, coins: 999 }], 4700)
  assert.equal(state.profile.coins, 24)
  assert.equal(state.sales, 2)
  advance(state, [pick(6800, 1), pick(7100, 2), pick(7400, 3), give(9500), give(9700), give(9900)], 9900)
  assert.equal(state.profile.coins, 36)
  assert.equal(capacityFor(state.sales), 6)
})

test('Paid cosmetics and starter grants cannot be imported from the browser', () => {
  const farm = newFarm(0)
  const dress = {
    type: 'outfit',
    character: 'bonk',
    look: { ...farm.profile.looks.bonk, hats: 'sprout' },
    cost: 8,
  }
  assert.throws(() => newFarm(0, dress), InvalidAction)
  for (const entry of [
    { ...dress, cost: 0 },
    { ...dress, character: 'unknown' },
    { ...dress, look: { ...dress.look, glasses: 'bogus' } },
  ])
    assert.throws(() => advance(farm, [entry], 0), InvalidAction)
  advance(farm, [dress], 0)
  assert.equal(farm.profile.coins, 8)
  assert.deepEqual(farm.profile.owned, ['sprout'])
  advance(farm, [{ ...dress, cost: 0 }], 0)
  assert.equal(farm.profile.coins, 8)
})

test('Login requires a completed trial, origin, browser nonce and wallet signature. Writes are versioned.', async (t) => {
  const db = createClient({ url: ':memory:' })
  t.after(() => db.close())
  const handle = game(db)
  const { publicKey, secretKey } = ed25519.keygen()
  const wallet = bs58.encode(publicKey)
  const host = 'farm.example'
  let cookies = {}
  async function send(op, inputs = {}, jar = cookies, origin = 'https://' + host) {
    const headers = {
      host,
      origin,
      'content-type': 'application/json',
      cookie: Object.entries(jar)
        .map(([k, v]) => k + '=' + v)
        .join('; '),
    }
    const res = {
      setHeader(k, v) {
        if (k !== 'Set-Cookie') return
        for (const cookie of v) {
          assert.match(cookie, /^__Host-.*; HttpOnly; SameSite=Lax;.*; Secure$/)
          const [name, value] = cookie.split(';')[0].split('=')
          cookies[name] = value
        }
      },
      end(data) {
        this.body = JSON.parse(data)
      },
    }
    await handle({ method: 'POST', headers, body: { op, ...inputs } }, res)
    return { status: res.statusCode, ...res.body }
  }
  async function signed() {
    const { message } = await send('challenge', { wallet })
    return { wallet, signature: bs58.encode(ed25519.sign(Buffer.from(message), secretKey)) }
  }
  assert.equal((await send('session', {}, cookies, 'https://different.example')).status, 403)
  assert.equal((await send('play', { wallet })).status, 401)
  const { trial } = await send('session')
  assert.equal((await send('login', await signed())).status, 428)
  const now = Date.now()
  await db.execute({ sql: 'UPDATE trials SET started=?', args: [now - 3000] })
  assert.equal((await send('trial', { actions: demo(now) })).coins, 16)
  assert.equal((await send('session', { trial }, {})).complete, true)
  const invalid = await signed()
  assert.equal((await send('login', { ...invalid, signature: bs58.encode(new Uint8Array(64)) })).status, 401)
  const expired = await signed()
  await db.execute('UPDATE challenges SET expires=0')
  assert.equal((await send('login', expired)).status, 401)
  const valid = await signed()
  const original = { ...cookies }
  assert.equal((await send('login', valid, {})).status, 401)
  assert.equal((await send('login', { ...valid, coins: 999999 })).status, 200)
  assert.equal((await send('login', valid, original)).status, 401)
  const { state, rev } = await send('session')
  assert.equal(state.profile.coins, 16)
  const action = {
    type: 'outfit',
    character: 'duck',
    look: { ...state.profile.looks.duck, hats: 'sprout' },
    cost: 8,
  }
  const batch = { wallet, rev, actions: [action] }
  assert.equal((await send('play', { ...batch, actions: [action, give(now)] })).status, 422)
  const replies = await Promise.all([send('play', batch), send('play', batch)])
  assert.deepEqual(replies.map((r) => r.status).sort(), [200, 409])
  const prior = { ...cookies }
  assert.equal((await send('logout')).status, 200)
  assert.equal((await send('play', batch, prior)).status, 401)
  assert.equal((await send('login', await signed())).status, 200)
  assert.equal((await send('session')).state.profile.coins, 8)
})
