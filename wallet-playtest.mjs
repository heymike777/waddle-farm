import { truckDay, truckLoads } from './src/truck.js'
import proposal from './skins.json' with { type: 'json' }
import { encodeShop, packs } from './src/skin-store.js'
import { heroes } from './src/outfits.js'
import {
  getTransactionDecoder,
  getTransactionEncoder,
  getCompiledTransactionMessageDecoder,
} from '@solana/kit'
import { gardenHire } from './src/economy.js'
import { landCost, neighbour, rank } from './src/estate.js'
import { penVisit, basketBody, atBasket } from './src/coop.js'
import {
  sessionSigner,
  base,
  rollup,
  chapterSize,
  readStage,
  stageSize,
  farmFor,
  storeFor,
  program,
} from './src/chain.js'
import { farms, hints, upgrades, openPad } from './src/chapter.js'
import { catalog } from './src/catalog.js'
import { useTestWallet } from './src/wallets.js'
import { chromium } from 'playwright'
import { createServer, loadEnv } from 'vite'
import { ed25519 } from '@noble/curves/ed25519.js'
import bs58 from 'bs58'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

mkdirSync('test-results', { recursive: true })
const local = process.env.FARM_TEST_URL
const vite = local ? null : await createServer({ server: { host: '127.0.0.1', port: 5191 } })
await vite?.listen()
const targetURL = new URL(local || vite.resolvedUrls.local[0])
const loopback = useTestWallet(targetURL)
if (loopback) targetURL.searchParams.set('wallet', 'devnet')
const url = targetURL.href
const { FRONTEND_RPC_URL } = loadEnv('development', process.cwd(), 'FRONTEND_RPC_URL')
const l1 = new URL(FRONTEND_RPC_URL?.trim() || base).href
const erUrl = new URL(rollup).href
const isRpc = (url) => url.href === l1 || url.href === erUrl
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  const { secretKey, publicKey } = ed25519.keygen()
  const address = bs58.encode(publicKey)
  const presets = new Map()
  let approvals = 0,
    farm,
    solanaFarm,
    checkpoints = 0,
    owned = false,
    delegated = false
  const { collection, configAddress, assetAddress } = await storeFor(address)
  const core = 'CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d'
  const assets = new Map(
    heroes
      .slice(1)
      .filter((id) => !['sol', 'loader', 'pudgy-blue', 'pudgy-pink', 'pengu'].includes(id))
      .map((id) => [id, sessionSigner().wallet]),
  )
  const reward = await assetAddress('loader')
  const { farm: pda } = await farmFor(address)
  const signature = bs58.encode(new Uint8Array(64).fill(1))
  const account = (owner, data) => ({ owner, data: [data.toString('base64'), 'base64'] })
  await page.route(isRpc, async (route) => {
    const { id, method, params } = route.request().postDataJSON()
    const er = route.request().url() === erUrl
    let result
    if (method === 'getGenesisHash') result = 'EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG'
    else if (method === 'getIdentity') result = { identity: 'MEUGGrYPxKk17hCr7wpT6s8dtNokZj5U2L57vjYMS8e' }
    else if (method === 'getBalance') result = { value: 1e9 }
    else if (method === 'getLatestBlockhash')
      result = { value: { blockhash: bs58.encode(publicKey), lastValidBlockHeight: 4000 } }
    else if (method === 'getSignatureStatuses')
      result = { value: [{ confirmationStatus: 'confirmed', err: null }] }
    else if (method === 'getAccountInfo' && params[0] === configAddress) {
      result = { value: account(program, Buffer.from(encodeShop(proposal))) }
    } else if (method === 'getMultipleAccounts') {
      result = {
        value: params[0].map((id) =>
          id === reward && assets.has('loader') ? account(core, Buffer.of(1)) : null,
        ),
      }
    } else if (method === 'getAccountInfo') {
      assert.equal(params[0], pda)
      result = {
        value: farm
          ? account(
              !er && delegated ? 'DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh' : program,
              er ? farm : solanaFarm,
            )
          : null,
      }
    } else if (method === 'getProgramAccounts') {
      result = Array.from(assets, ([id, pubkey]) => {
        const uri = Buffer.from('https://waddle.farm/nft/' + id + '.json')
        const data = Buffer.concat([
          Buffer.of(1),
          publicKey,
          Buffer.of(2),
          bs58.decode(collection),
          Buffer.alloc(8),
          uri,
          Buffer.of(0),
        ])
        data.writeUInt32LE(uri.length, 70)
        return { pubkey, account: account(core, data) }
      })
    } else if (method === 'sendTransaction') {
      const tx = getTransactionDecoder().decode(Buffer.from(params[0], 'base64'))
      const msg = getCompiledTransactionMessageDecoder().decode(tx.messageBytes)
      const ix = msg.instructions.find((i) => msg.staticAccounts[i.programAddressIndex] === program)
      assert.equal(msg.staticAccounts[ix.programAddressIndex], program)
      const payer = msg.staticAccounts[0]
      assert.ok(ed25519.verify(tx.signatures[payer], tx.messageBytes, bs58.decode(payer)))
      if (ix.data[0] === 9 || ix.data[0] === 6) {
        assert.equal(er, delegated)
        assert.equal(ix.data[0], delegated ? 6 : 9)
        assert.equal(payer, address)
        if (!farm) {
          farm = Buffer.alloc(chapterSize)
          farm.write('FD1', 273)
          farm.write('FD1', 472)
          farm[0] = 3
          farm.writeBigUInt64LE(14n, 478)
          farm.set(publicKey, 1)
          farm.writeUInt32LE(16, 77)
          farm.writeUInt32LE(1, 81)
        }
        farm.set(ix.data.slice(1), 33)
        farm.writeBigInt64LE(BigInt(Date.now() + 3600000), 65)
        farm.writeUInt32LE(farm.readUInt32LE(73) + 1, 73)
        if (!delegated) solanaFarm = Buffer.from(farm)
        delegated = true
      } else if (ix.data[0] === 13) {
        checkpoints++
        assert.ok(er && delegated)
        assert.equal(payer, bs58.encode(farm.subarray(33, 65)))
        assert.equal(ix.data.length, 5)
        const revision = farm.readUInt32LE(73)
        assert.ok(Buffer.from(ix.data).readUInt32LE(1) <= revision)
        if (farm.readUInt32LE(178) < revision) {
          farm.writeUInt32LE(revision, 178)
          farm[182]++
          solanaFarm = Buffer.from(farm)
        }
      } else if (ix.data[0] === 19) {
        assert.equal(payer, address)
        assert.ok(!er)
        assert.equal(ix.data[1], 2)
        assert.equal(Buffer.from(ix.data).readBigUInt64LE(10), 950_000_000n)
        const keys = Array.from(ix.accountIndices, (index) => msg.staticAccounts[index])
        assert.equal(keys[5], proposal.feeWallet)
        assert.equal(keys[6], configAddress)
        for (const [i, { id }] of packs[1].items.entries()) {
          assert.equal(keys[7 + i], await assetAddress(id, ix.data.slice(2, 10)))
          assets.set(id, keys[7 + i])
        }
      } else if (ix.data[0] === 18) {
        assert.equal(payer, address)
        assert.ok(!er)
        const keys = Array.from(ix.accountIndices, (index) => msg.staticAccounts[index])
        const id = heroes[ix.data[1] - 1]
        assert.equal(keys[5], proposal.feeWallet)
        assert.equal(keys[7], configAddress)
        assert.equal(keys[6], await assetAddress(id, ix.data.slice(2, 10)))
        assert.equal(Buffer.from(ix.data).readBigUInt64LE(10), BigInt(proposal.skins[id].lamports))
        if (id === 'loader') {
          assert.equal(keys[6], reward)
          assert.equal(keys[8], pda)
          assert.equal(solanaFarm.readUInt16LE(183), proposal.skins.loader.trucks)
        } else if (id === 'jupiter') {
          assert.equal(msg.instructions.length, 1)
          assert.equal(Buffer.from(ix.data).readBigUInt64LE(10), 500_000_000n)
        } else {
          assert.equal(id, 'sol')
          const cap = msg.instructions[1]
          assert.deepEqual([...cap.data.slice(0, 2)], [5, 0])
          assets.set('sprout', msg.staticAccounts[cap.accountIndices[6]])
          owned = true
        }
        assets.set(id, keys[6])
      } else {
        assert.ok(er)
        assert.equal(payer, bs58.encode(farm.subarray(33, 65)))
        assert.equal(Buffer.from(ix.data).readUInt32LE(1), farm.readUInt32LE(73))
        if (ix.data[0] === 14) {
          assert.equal(ix.data.length, 10)
          const [hero, hat, pack, glasses, effect] = ix.data.slice(5)
          if (hero > 1) assert.equal(msg.staticAccounts[ix.accountIndices[2]], assets.get(heroes[hero - 1]))
          if (hat === 3) assert.equal(msg.staticAccounts[ix.accountIndices.at(-1)], assets.get('sprout'))
          presets.set(hero, [hat, pack, glasses, effect])
          const compact = [...presets.keys()].some((id) => id > 18)
          farm.write(compact ? 'WD2' : 'WD1', 424)
          farm[427] = hero
          farm.fill(0, 388, 424)
          for (const [id, [h, b, g, e]] of presets) {
            if (compact) {
              const offset = 388 + 4 * Math.floor((id - 1) / 3)
              const packed = h | (b << 3) | ((g - 1) << 6) | ((e - 1) << 8)
              farm.writeUInt32LE(farm.readUInt32LE(offset) | (packed << (10 * ((id - 1) % 3))), offset)
            } else farm.set([h | (b << 4), g | (e << 4)], 388 + (id - 1) * 2)
          }
        } else if (ix.data[0] === 7) {
          assert.equal(ix.data.length, 6)
          assert.notEqual(ix.data[5], farm[475])
          farm[475] = ix.data[5]
        } else if (ix.data[0] === 1 && ix.data[5] === 24) {
          const bytes = Buffer.from(ix.data)
          assert.ok(Math.hypot(bytes.readInt16LE(6) - 1450, bytes.readInt16LE(8) + 2720) <= 780)
          assert.equal(farm[475], 0)
          assert.equal(farm[87], 0)
          const coins = farm.readUInt32LE(77)
          assert.ok(coins >= gardenHire[0])
          farm.writeUInt32LE(coins - gardenHire[0], 77)
          farm[87] = 1
          farm.write('FD1', 273)
          farm.writeUInt32LE(Math.floor(Date.now() / 1000) + 600, 185)
          farm[476] |= 2
          farm.writeBigUInt64LE(farm.readBigUInt64LE(478) + 250n, 478)
        } else if (ix.data[0] === 10) {
          assert.equal(farm[475], 2)
          const b = Buffer.from(ix.data),
            op = b[5],
            offset = 486
          assert.equal(b.length, 19)
          const [x, z] = [b.readInt16LE(6), b.readInt16LE(8)]
          const stage = readStage(farm, offset)
          penVisit(stage, { op, arg: b[18], x: x / 1000, z: z / 1000, at: Number(b.readBigInt64LE(10)) })
          if (op === 7) {
            assert.equal(stage.sales, 0)
            assert.ok(stage.stock[2] >= 2)
            stage.stock[2] -= 2
            farm[offset] = 24
            farm[offset + 4] = 1
            farm[offset + 8] = 2
          }
          farm.set(stage.stock, offset + 20)
          farm.writeUInt32LE(stage.extra, offset + 12)
          stage.ready.forEach((v, j) => farm.writeUInt32LE(v, offset + 38 + j * 4))
          stage.stalls.forEach((v, j) => farm.writeUInt16LE(v, offset + 65 + j * 2))
          farm.writeInt16LE(x, offset + 73)
          farm.writeInt16LE(z, offset + 75)
          farm.writeBigInt64LE(b.readBigInt64LE(10), offset + 77)
          farm[offset + 85] = stage.site
          farm[offset + 87] = stage.flags
        } else if (ix.data[0] === 1) {
          assert.equal(farm[475], 1)
          for (let offset = 5; offset < ix.data.length; offset += 13) {
            const plot = ix.data[offset]
            if (plot === 20) {
              assert.ok(farm[285] > 0)
              farm[285]--
              if (++farm[284] === 4) {
                farm[284] = 0
                farm.writeUInt32LE(1, 280)
                farm.writeUInt32LE(24, 276)
                farm.writeBigUInt64LE(459n, 478)
              }
            } else {
              assert.ok(plot < 20)
              assert.ok(++farm[285] <= 10)
            }
          }
        } else {
          assert.equal(ix.data[0], 3)
          delegated = false
        }
        farm.writeUInt32LE(farm.readUInt32LE(73) + 1, 73)
      }
      if (!delegated && farm) solanaFarm = Buffer.from(farm)
      result = signature
    } else throw Error(method)
    await route.fulfill({ json: { jsonrpc: '2.0', id, result } })
  })
  await page.exposeFunction('approve', (data) => {
    const tx = getTransactionDecoder().decode(Uint8Array.from(data))
    if (!approvals++) return null
    return Array.from(
      getTransactionEncoder().encode({
        ...tx,
        signatures: { [address]: ed25519.sign(tx.messageBytes, secretKey) },
      }),
    )
  })
  await page.addInitScript((address) => {
    localStorage.setItem('pocket-harvest.wardrobe.v1', JSON.stringify({ coins: 999999, owned: ['crown'] }))
    if (!sessionStorage.getItem('wallet-available')) return
    window.addEventListener('wallet-standard:app-ready', ({ detail }) => {
      const account = { address, chains: ['solana:devnet'], features: ['solana:signTransaction'] }
      detail.register({
        name: 'Jupiter Mobile',
        chains: account.chains,
        features: {
          'standard:connect': { connect: async () => ({ accounts: [account] }) },
          'solana:signTransaction': {
            signTransaction: async ({ transaction, chain }) => {
              if (chain !== 'solana:devnet') throw Error('Incorrect network')
              const signed = await window.approve(Array.from(transaction))
              if (!signed) throw Error('Cancelled')
              return [{ signedTransaction: Uint8Array.from(signed) }]
            },
          },
        },
      })
    })
  }, address)
  const wait = async (id, value) =>
    page.waitForFunction(
      ([id, value]) => document.getElementById(id).textContent === String(value),
      [id, value],
    )
  const tap = async (selector) => {
    await page.locator(selector).tap({ force: selector !== '#gear' })
    // The first Wardrobe visit loads the sculpt chunk on demand.
    if (selector === '#gear') await page.locator('#settings[open]').waitFor()
  }
  if (loopback) {
    const calls = []
    const track = (req) => {
      if (isRpc(new URL(req.url()))) calls.push(req.url())
    }
    page.on('request', track)
    await page.goto(targetURL.origin)
    await page.locator('#wallet.linked').waitFor()
    await tap('#order')
    await wait('total', 16)
    await wait('need', 2)
    assert.ok(await page.locator('#account').isHidden())
    await tap('#wallet')
    await wait('farm-address', 'Test wallet')
    assert.ok(await page.locator('#connect').isHidden())
    await page.locator('#wallet-back').tap()
    await page.locator('#account').waitFor({ state: 'hidden' })
    await tap('#gear')
    await page.locator('#packs').tap()
    await page.screenshot({ path: 'test-results/local-packs.png', animations: 'disabled' })
    await page.locator('button[data-pack="1"]').tap()
    await wait('sign-title', 'Wardrobe · Devnet')
    assert.ok(await page.locator('#try-demo').isHidden())
    await tap('#wallet-back')
    await page.locator('#account').waitFor({ state: 'hidden' })
    await page.locator('[data-slot=hats]').tap()
    await tap('[data-item=sprout]')
    await wait('resume', 'Connect wallet')
    await tap('[data-item=none]')
    await wait('resume', 'Save & play')
    await tap('#resume')
    await page.reload()
    await page.locator('#wallet.linked').waitFor()
    await wait('total', 16)
    await wait('mode-progress', '4 / 50')
    await tap('#gear')
    await tap('[data-slot=hats]')
    assert.equal(await page.locator('[data-item=none]').getAttribute('aria-pressed'), 'true')
    await tap('#resume')
    // Load just before the main goal, then let the game settle the last order.
    async function finishOrder(sales, inventory) {
      await page.evaluate(
        ({ sales, inventory }) => {
          const key = 'pocket-harvest.local.v1'
          const profile = JSON.parse(localStorage.getItem(key))
          Object.assign(profile.fields[profile.active], { sales, inventory, position: { x: 1.16, z: 4.74 } })
          localStorage.setItem(key, JSON.stringify(profile))
        },
        { sales, inventory },
      )
      await page.reload()
      await wait('mode-progress', sales === 13 ? '50 / 50' : '20 / 20')
      assert.ok(await page.locator('#modes').isHidden())
      assert.ok(await page.locator('#west').isHidden())
    }
    async function fundAndExpand(zone) {
      await page.evaluate(
        (cost) => {
          const key = 'pocket-harvest.local.v1'
          const p = JSON.parse(localStorage[key])
          p.fields[p.active].coins += cost
          localStorage[key] = JSON.stringify(p)
        },
        landCost(neighbour(zone)),
      )
      await page.reload()
      await page.locator('#land-pad').waitFor()
      await page.waitForTimeout(650)
      await tap('#land-pad')
      await page.locator('#west').waitFor()
      const p = await page.evaluate(() => JSON.parse(localStorage['pocket-harvest.local.v1']))
      assert.equal(p.active, zone)
      assert.equal(p.frontier, rank(zone) + 1)
      assert.equal(p.paid, 0)
      await tap('#west')
    }
    await finishOrder(13, 2)
    await wait('total', 24)
    await tap('#mode-button')
    await wait('mode-go', 'Back to farm')
    await tap('.destination:last-child')
    await wait('mode-go', '480 coins left')
    assert.ok(await page.locator('#mode-go').isDisabled())
    await tap('#mode-close')
    await tap('#land-pad')
    await wait('total', 0)
    await page.reload()
    await wait('land-left', '456 left')
    await page.screenshot({ path: 'test-results/land-deposit.png', animations: 'disabled' })
    await fundAndExpand(0)
    await wait('mode-progress', '0 / 20')
    // Walk both ways on the same document. Buy once and wait on the pad.
    await page.evaluate(() => (window.estateTest = true))
    await page.locator('#modes').waitFor({ state: 'hidden' })
    await wait('total', 24)
    assert.ok(await page.locator('#bag-pad').isHidden())
    await tap('#gear')
    await tap('[data-slot=backpacks]')
    await tap('[data-item=exchange]')
    await tap('#visit-workshop')
    await wait('mode-progress', '50 / 50')
    await page.locator('#bag-pad[data-pack="exchange"]').waitFor()
    await page.waitForTimeout(1200)
    await wait('total', 24)
    assert.ok(await page.locator('#hire-pad').isHidden())
    await page.screenshot({ path: 'test-results/workshop.png' })
    await tap('#bag-pad')
    await wait('total', 4)
    await page.waitForTimeout(1400)
    await wait('bag-count', '🎒 🥕 0/15  🥔 0/15')
    await tap('#west')
    await page.locator('#east[aria-label="Walk to Gear Workshop"]').waitFor()
    assert.ok(await page.locator('#bag-pad').isHidden())
    await wait('total', 4)
    await tap('#west')
    await wait('mode-progress', '0 / 20')
    assert.ok(await page.evaluate(() => window.estateTest))
    await wait('bag-count', '🎒 🥕 0/15  🥔 0/15')
    // The second purchase extends the lane across map pages.
    await finishOrder(19, 4)
    await fundAndExpand(1)
    await wait('mode-progress', '0 / 60')
    await fundAndExpand(8)
    await wait('mode-progress', '0 / 40')
    assert.ok(await page.locator('#modes').isHidden())
    // An unattended coop can finish the whole trough. Only take the eggs that fit.
    await page.evaluate(() => {
      const key = 'pocket-harvest.local.v1'
      const profile = JSON.parse(localStorage.getItem(key))
      const coop = profile.fields[2]
      coop.upgrades[4] = 2
      coop.site = 63
      coop.stalls[0] = 60
      coop.ready[1] = Math.floor(Date.now() / 1000) - 200
      localStorage.setItem(key, JSON.stringify(profile))
    })
    await page.reload()
    await wait('basket-label', '🥚 60 · Collect')
    await page.waitForTimeout(700)
    await tap('#basket-label')
    // The route may also pick up eggs from the nests. Check conservation below.
    const filled = page.locator('#basket-label').filter({ hasText: '🥚 full' })
    await filled.waitFor()
    const remaining = await filled.textContent()
    await page.reload()
    await wait('basket-label', remaining)
    const collected = await page.evaluate(() => JSON.parse(localStorage['pocket-harvest.local.v1']).fields[2])
    const pickup = collected.position
    assert.ok(atBasket(pickup))
    assert.ok(Math.hypot(pickup.x - basketBody.b.x, pickup.z - basketBody.b.z) >= basketBody.radius - 1e-6)
    assert.equal(collected.stock[2], 15)
    assert.equal(
      collected.stalls[1] + collected.stock[2] + collected.site.toString(2).replaceAll('0', '').length,
      66,
    )
    await page.evaluate(() => {
      const key = 'pocket-harvest.local.v1'
      const profile = JSON.parse(localStorage.getItem(key))
      profile.fields[2].mask = 1
      profile.fields[2].stock[2] = 0
      profile.frontier = 4
      profile.active = 3
      localStorage.setItem(key, JSON.stringify(profile))
    })
    await page.reload()
    await wait('work-stock', 'Walk through grass')
    const coins = Number(await page.locator('#total').textContent())
    await page.waitForTimeout(900)
    await page.touchscreen.tap(102, 207)
    await page.locator('#bag-count').filter({ hasText: '🌿' }).waitFor()
    await page.waitForTimeout(1100)
    await tap('#trough-label')
    await wait('work-stock', 'Sheep are grazing')
    await wait('basket-label', '🧶 3/16 · Collect')
    await tap('#basket-label')
    await page.locator('#bag-count').filter({ hasText: '🧶 3/15' }).waitFor()
    await page.waitForTimeout(1000)
    await tap('#order')
    await wait('total', coins + 27)
    await wait('mode-progress', '3 / 60')
    console.log('Walk through grass, load trough, collect and sell wool OK')
    // A repeat tap buys exactly one more level on a multi-level platform.
    await page.evaluate(() => {
      const key = 'pocket-harvest.local.v1',
        p = JSON.parse(localStorage[key])
      for (const field of p.fields) field.coins = 0
      Object.assign(p.fields[3], {
        coins: 610,
        position: { x: -4.6, z: 1.04, at: 0 },
      })
      localStorage[key] = JSON.stringify(p)
    })
    await page.reload()
    await wait('total', 610)
    await page.waitForTimeout(1000)
    const upgrade = async (slot, balance, message) => {
      await tap('[data-site="pad-' + slot + '"]')
      await wait('total', balance)
      await page.locator('#toast.confirmed').filter({ hasText: message }).waitFor()
      await page.waitForTimeout(520)
    }
    await upgrade(0, 520, '3 → 4 sheep')
    await page.waitForTimeout(1500)
    await wait('total', 520)
    await upgrade(0, 340, '4 → 5 sheep')
    await upgrade(1, 160, '20 → 22 plots')
    await upgrade(2, 0, '7s → 6s')
    await wait('pen-rate', '🐑 5 · 🧶 6s')
    await page.reload()
    await wait('pen-rate', '🐑 5 · 🧶 6s')
    await page.waitForTimeout(850)
    await tap('[data-site="pad-2"]')
    await page.locator('#toast.short').filter({ hasText: 'Earn 400 more coins' }).waitFor()
    await wait('total', 0)
    console.log('Flock, repeat purchase, pasture, shears, restore and insufficient funds OK')
    // Walking cuts real plots, a short visit costs nothing, and a full hold
    // pays for one mill. No synthetic station or purchase events.
    await page.evaluate(() => {
      const key = 'pocket-harvest.local.v1',
        p = JSON.parse(localStorage[key])
      p.active = 8
      p.frontier = 5
      for (const field of p.fields) field.coins = 0
      const mill = p.fields[8]
      mill.position = { x: -1.35, z: 0.81, at: 0 }
      mill.coins = 520
      localStorage[key] = JSON.stringify(p)
    })
    await page.reload()
    await wait('work-stock', 'Walk through wheat')
    await page.keyboard.down('w')
    await page.waitForFunction(
      () => JSON.parse(localStorage['pocket-harvest.local.v1']).fields[8].stock[0] >= 6,
    )
    await page.keyboard.up('w')
    await tap('#mode-button')
    await tap('#map-pages button:nth-child(3)')
    await tap('.destination[aria-label="Windmill Fields"]')
    await tap('#mode-go')
    await page.locator('[data-site="station-2"].mill').waitFor()
    const pad = '[data-site="pad-0"]'
    await page.waitForTimeout(800)
    await tap(pad)
    await page.waitForFunction((sel) => document.querySelector(sel).style.getPropertyValue('--paid'), pad)
    await page.keyboard.down('a')
    await page.waitForFunction((sel) => !document.querySelector(sel).style.getPropertyValue('--paid'), pad)
    await page.keyboard.up('a')
    await page.waitForTimeout(900)
    await wait('total', 520)
    await tap(pad)
    await wait('total', 40)
    await page.locator(pad).waitFor({ state: 'hidden' })
    await page.waitForFunction(
      () => JSON.parse(localStorage['pocket-harvest.local.v1']).fields[4].stock[4] >= 2,
    )
    await tap('#order')
    await wait('total', 88)
    await page.reload()
    await wait('mode-progress', '2 / 50')
    assert.ok(await page.locator(pad).isHidden())
    console.log('Walkable wheat, cancelled hold, second mill, automatic milling and sale OK')

    await page.evaluate(() => {
      const key = 'pocket-harvest.local.v1'
      const profile = JSON.parse(localStorage[key])
      profile.active = 1
      Object.assign(profile.fields[1], {
        coins: 675,
        sales: 0,
        inventory: 0,
        received: 0,
        worker: false,
        position: { x: 0, z: 0.81 },
      })
      localStorage[key] = JSON.stringify(profile)
    })
    await page.reload()
    await page.locator('#wallet.linked').waitFor()
    const balance = Number(await page.locator('#total').textContent())
    await tap('#wallet')
    await tap('#farmhand')
    await wait('total', balance - gardenHire[1])
    const clockTarget = page.locator('#hire-pad[aria-label^="Shift remaining"]')
    await clockTarget.waitFor({ state: 'attached' })
    // The timer is drawn by the scene. The HTML hit area must never paint over the player.
    assert.equal(await clockTarget.evaluate((el) => getComputedStyle(el).opacity), '0')
    assert.ok(await clockTarget.boundingBox())
    await page.waitForFunction(
      () => JSON.parse(localStorage['pocket-harvest.local.v1']).fields[1].hand?.cargo === 4,
    )
    await wait('total', balance - gardenHire[1] + 24)
    await tap('#east')
    await wait('total', balance - gardenHire[1] + 24 + 12)
    const result = await page.evaluate(() => JSON.parse(localStorage['pocket-harvest.local.v1']))
    assert.equal(result.active, 0)
    assert.equal(result.fields[1].inventory, 0)
    assert.equal(result.fields[1].sales, 2)
    console.log('Potato farmhand hires, harvests and pays for orders across zones OK')
    // The automatic route through the sheep pen passes within feeding range.
    await page.evaluate(() => {
      const key = 'pocket-harvest.local.v1',
        profile = JSON.parse(localStorage[key])
      profile.active = 3
      profile.frontier = 5
      const sheep = profile.fields[3]
      sheep.position = { x: 0, z: 0.81 }
      // Fill the grass slots so walking through ripe grass cannot add to them.
      sheep.stock[0] = 15
      sheep.stalls[0] = 0
      profile.fields[0].inventory = 8
      profile.fields[1].inventory = 7
      localStorage[key] = JSON.stringify(profile)
    })
    await page.reload()
    const bag = page.locator('#bag-count')
    await bag.filter({ hasText: /🥕 8.*🥔 7.*🌿 15/ }).waitFor()
    const packed = await bag.getAttribute('aria-label')
    await tap('.cross-river')
    await page.locator('[data-site="station-2"].mill').waitFor()
    assert.equal(await bag.getAttribute('aria-label'), packed)
    // On wake the wall clock can advance while animation time stands still.
    // Load both gardens' crops from another zone and leave the grass in the bag.
    await page.locator('#truck-button').tap()
    await page.evaluate(() => {
      const now = Date.now.bind(Date)
      Date.now = () => now() + 90_000
    })
    await tap('#to-truck')
    await page.waitForFunction(
      () =>
        document.querySelector('#account').open || JSON.parse(localStorage['pocket-harvest.local.v1']).truck,
    )
    assert.ok(await page.locator('#account').isHidden())
    const shipment = await page.evaluate(() => JSON.parse(localStorage['pocket-harvest.local.v1']))
    assert.deepEqual(shipment.truck.loaded.slice(0, 2), [8, 7])
    assert.equal(shipment.fields[3].stock[0], 15)
    assert.equal(shipment.fields[0].inventory, 0)
    assert.equal(shipment.fields[1].inventory, 0)
    console.log('Truck accepts mixed loads after device sleep OK')
    const day = truckDay(Date.now())
    await page.evaluate(
      ({ day, limits, goal }) => {
        const key = 'pocket-harvest.local.v1',
          profile = JSON.parse(localStorage[key])
        profile.truck = { ...profile.truck, day, completed: goal - 1, loaded: limits, bonusPaid: false }
        profile.truck.loaded[0]--
        profile.fields[0].inventory = 1
        profile.fields[0].position = { x: 0, z: 0, at: 0 }
        localStorage[key] = JSON.stringify(profile)
      },
      { day, limits: truckLoads[day % truckLoads.length], goal: proposal.skins.loader.trucks },
    )
    await page.reload()
    await page.locator('#truck-button').tap()
    await wait('to-truck', 'Walk to truck · 1 item')
    await page.locator('#to-truck').tap()
    await page.waitForFunction(
      (goal) => JSON.parse(localStorage['pocket-harvest.local.v1']).truck.completed === goal,
      proposal.skins.loader.trucks,
      { timeout: 60000 },
    )
    assert.ok(await page.locator('#review').isHidden())
    assert.equal(approvals, 0)
    assert.deepEqual(calls, [])
    page.off('request', track)
    console.log('Wallet-free local play and local deliveries without Devnet claims OK')
    assets.delete('jupiter')
    await page.evaluate(() => {
      sessionStorage.setItem('wallet-available', 'yes')
      const id = JSON.parse(localStorage['pocket-harvest.local.v1']).wallet
      localStorage.setItem('pocket-harvest.test-skins.' + id, JSON.stringify(['jupiter', 'loader']))
    })
    await page.reload()
    await tap('#gear')
    await page.locator('[data-item=jupiter]').tap()
    await wait('resume', 'Connect wallet')
    await tap('#resume')
    await page.locator('.wallet-choice.available').tap()
    await wait('confirm', 'Mint · 0.5 SOL')
    await page.screenshot({ path: 'test-results/local-devnet-checkout.png', animations: 'disabled' })
    assert.match(await page.locator('#shopping-list').textContent(), /Jupiter Cat · 0\.5 SOL/)
    assert.equal(approvals, 0)
    await tap('#confirm')
    await page.waitForFunction(() =>
      document.querySelector('#mint-status').textContent.includes('not confirmed'),
    )
    assert.ok(!assets.has('jupiter'))
    await tap('#back')
    await page.locator('#review').waitFor({ state: 'hidden' })
    await wait('resume', 'Mint · 0.5 SOL')
    await page.locator('#resume').tap()
    await page.locator('#confirm').tap()
    await page.locator('#settings').waitFor({ state: 'hidden' })
    assert.equal(approvals, 2)
    assert.ok(assets.has('jupiter'))
    await page.reload()
    await page.locator('#gear[data-current=jupiter]').waitFor()
    await tap('#gear')
    await page.locator('[data-item=loader]').tap()
    await wait('resume', '0 / 3 trucks')
    await page.locator('#shop-wallet').tap()
    await page.getByText(/^Disconnect /).tap()
    await wait('resume', 'Connect wallet')
    assert.equal(await page.locator('#gear').getAttribute('data-current'), 'duck')
    assert.equal(farm, undefined)
    await page.evaluate(() => sessionStorage.removeItem('wallet-available'))
    approvals = 0
    console.log('Local farm with separate Devnet checkout, cancellation, NFT restore and unlink OK')
  }
  await page.goto(url)
  await page.locator('#wallet').waitFor({ state: 'visible' })
  await wait('sign-title', 'Waddle Farm')
  await page.screenshot({ path: 'test-results/welcome.png', animations: 'disabled' })
  const demoCalls = []
  const watchDemo = (req) => {
    if (isRpc(new URL(req.url()))) demoCalls.push(req.method())
  }
  const otherSaves = () =>
    page.evaluate(() => [
      { ...localStorage },
      Object.fromEntries(Object.entries(sessionStorage).filter(([key]) => key !== 'pocket-harvest.demo.v1')),
    ])
  const beforeDemo = await otherSaves()
  page.on('request', watchDemo)
  await page.locator('#play-demo').tap()
  await page.waitForURL((link) => link.searchParams.get('demo') === '1')
  await wait('mode-name', 'Demo Mode')
  await wait('total', 50000)
  await page.screenshot({ path: 'test-results/demo.png' })
  await page.locator('#truck-button').tap()
  await wait('to-truck', 'Walk to truck · 4 items')
  assert.equal(await page.locator('#freight-goods > div').count(), 10)
  await tap('#scores-tab')
  assert.match(await page.locator('#rank-note').innerText(), /Local preview only/)
  await tap('#truck-close')
  await tap('#order')
  await wait('total', 50016)
  assert.ok(await page.locator('#account').isHidden())
  await tap('#gear')
  await tap('[data-slot=hats]')
  await tap('[data-item=crown]')
  await wait('resume', 'Connect wallet')
  await tap('[data-item=none]')
  await wait('resume', 'Save & play')
  await tap('#resume')
  await page.locator('#settings').waitFor({ state: 'hidden' })
  await tap('#mode-button')
  await page.locator('#map-pages button:nth-child(4)').tap()
  await tap('.destination[aria-label="Honeybread Village"]')
  await wait('mode-go', 'Visit Honeybread Village')
  await page.locator('#mode-go').tap()
  await page.locator('#modes').waitFor({ state: 'hidden' })
  await page.reload()
  await wait('total', 50016)
  await page.locator('#mode-button').tap()
  await wait('mode-title', 'Honeybread Village')
  await tap('#mode-close')
  await tap('#gear')
  await tap('[data-slot=hats]')
  assert.equal(await page.locator('[data-item=none]').getAttribute('aria-pressed'), 'true')
  await tap('#resume')
  await page.locator('#wallet').tap()
  await wait('sign-title', 'Demo farm')
  await page.screenshot({ path: 'test-results/demo-menu.png', animations: 'disabled' })
  assert.deepEqual(await otherSaves(), beforeDemo)
  await page.locator('#connect').tap()
  await page.waitForURL(url)
  await wait('sign-title', 'Waddle Farm')
  assert.equal(await page.evaluate(() => sessionStorage.getItem('pocket-harvest.demo.v1')), null)
  assert.deepEqual(await otherSaves(), beforeDemo)
  assert.deepEqual(demoCalls, [])
  assert.equal(approvals, 0)
  page.off('request', watchDemo)
  console.log('Demo delivery, wardrobe, zone travel, reload and reset without RPC OK')
  await page.keyboard.press('Escape')
  await page.locator('#restore-farm').tap()
  await wait('sign-title', 'Restore my farm')
  const restoreUrl = new URL(url)
  restoreUrl.hash = '#restore'
  assert.ok(
    (await page.locator('#wallets a').first().getAttribute('href')).includes(
      encodeURIComponent(restoreUrl.href),
    ),
  )
  await page.keyboard.press('Escape')
  await wait('sign-title', 'Waddle Farm')
  await page.locator('#new-game').tap()
  await page.locator('#account').waitFor({ state: 'hidden' })
  await wait('total', 0)
  await tap('#mode-button')
  assert.equal(await page.locator('#weekly-tab').count(), 0)
  await tap('#mode-close')
  assert.equal(approvals, 0)
  await tap('#order')
  await wait('sign-title', 'First delivery complete!')
  await page.locator('#connect').waitFor({ state: 'visible' })
  await wait('total', 16)
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#account').isVisible())
  const choices = page.locator('.wallet-choice')
  assert.equal(await choices.count(), 4)
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.wallet-choice img')].every((i) => i.naturalWidth),
  )
  await page.screenshot({ path: 'test-results/signin.png' })
  const gameUrl = new URL(url)
  gameUrl.hash = '#delivery'
  const links = await page.locator('#wallets a').evaluateAll((anchors) => anchors.map((a) => a.href))
  assert.deepEqual(
    links,
    [
      'https://phantom.com/ul/browse/',
      'https://solflare.com/ul/v1/browse/',
      'https://backpack.app/ul/v1/browse/',
    ].map(
      (prefix) => prefix + encodeURIComponent(gameUrl.href) + '?ref=' + encodeURIComponent(gameUrl.origin),
    ),
  )
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text) => {
          window.copied = text
        },
      },
    }),
  )
  await choices.filter({ hasText: 'Jupiter' }).tap()
  assert.equal(await page.evaluate(() => window.copied), gameUrl.href)
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw Error('Denied')
    }
  })
  await choices.filter({ hasText: 'Jupiter' }).tap()
  assert.equal(await page.locator('#sign-status input').inputValue(), gameUrl.href)
  await page.setViewportSize({ width: 320, height: 568 })
  await tap('#connect')
  await page.screenshot({ path: 'test-results/wallet-small.png' })
  assert.ok(
    await page
      .locator('#account')
      .evaluate((el) => el.scrollWidth === el.clientWidth && el.scrollHeight === el.clientHeight),
  )
  await page.setViewportSize({ width: 390, height: 844 })
  const target = new URL(decodeURIComponent(new URL(links[2]).pathname.slice('/ul/v1/browse/'.length)))
  await page.context().clearCookies()
  await page.evaluate(() => sessionStorage.setItem('wallet-available', 'yes'))
  await page.goto(target.href)
  await page.reload()
  await page.locator('#connect').waitFor({ state: 'visible' })
  await wait('sign-title', 'First delivery complete!')
  assert.equal(await choices.count(), 4)
  const detected = page.locator('.wallet-choice.available')
  assert.match(await detected.textContent(), /Jupiter/)
  await page.screenshot({ path: 'test-results/wallet-detected.png' })
  await detected.tap()
  await page.waitForFunction(() => document.querySelector('#sign-status').textContent.includes('try again'))
  await detected.tap()
  await page.locator('#wallet.linked').waitFor({ state: 'visible' })
  await wait('total', 16)
  await wait('need', 2)
  await page.screenshot({ path: 'test-results/linked.png' })
  await tap('#wallet')
  await wait('hire-shortfall', `Earn ${gardenHire[0] - 16} more`)
  assert.ok(await page.locator('#farmhand').isDisabled())
  await page.keyboard.press('Escape')
  await page.locator('#account').waitFor({ state: 'hidden' })
  // Browsing the map never writes gameplay.
  const calls = []
  const track = (req) => {
    if (req.url() === erUrl) calls.push(req.url())
  }
  page.on('request', track)
  await tap('#mode-button')
  await wait('mode-stat', '14 XP')
  await wait('mode-progress', '4 / 50')
  await page.screenshot({ path: 'test-results/adventure.png', animations: 'disabled' })
  await tap('.destination:last-child')
  await wait('mode-title', 'Potato Hills')
  assert.ok(await page.locator('#mode-go').isDisabled())
  assert.equal(await page.locator('#weekly-tab').count(), 0)
  await tap('#mode-close')
  assert.deepEqual(calls, [])
  assert.equal(approvals, 2)
  page.off('request', track)
  console.log('Adventure map without a separate practice tab OK')
  await tap('#gear')
  await page.locator('#packs').tap()
  await page.locator('button[data-pack="2"]').tap()
  await wait('confirm', 'Mint · 0.95 SOL')
  await page.screenshot({ path: 'test-results/pack-checkout.png', animations: 'disabled' })
  await tap('#back')
  assert.equal(approvals, 2)
  await page.locator('button[data-pack="2"]').tap()
  await tap('#confirm')
  await page.locator('button[data-pack="2"]:disabled').waitFor()
  assert.equal(approvals, 3)
  await tap('#back')
  await page.locator('#settings [data-dismiss]').tap()
  await page.locator('#settings').waitFor({ state: 'hidden' })
  console.log('Penguins pack, cancel, one wallet signature and three NFTs OK')
  // Card order can differ from the stable on-chain IDs.
  const characterNumber = (id) => catalog.characters.findIndex((entry) => entry.id === id) + 1
  for (const [id, hero] of [
    ['phantom', 10],
    ['popcat', 11],
    ['solana', 12],
    ['helius', 13],
    ['magicblock', 14],
    ['orca', 15],
    ['raydium', 16],
    ['claynosaurz', 18],
  ]) {
    await tap('#gear')
    await page.locator('[data-item=' + id + ']').tap()
    await wait('rarity', `Character ${characterNumber(id)} of ${catalog.characters.length}`)
    await page.locator('#resume').tap()
    await page.locator('#settings').waitFor({ state: 'hidden' })
    assert.equal(farm[427], hero)
    assert.equal(await page.locator('#gear').getAttribute('data-current'), id)
  }
  assert.deepEqual([...farm.subarray(406, 424)], [...Array(7).fill([0x21, 0x11]).flat(), 0, 0, 0x21, 0x11])
  const outfits = [0, 0, 0]
  for (const [hero, id] of [
    [23, 'honey-bear'],
    [24, 'banana-scout'],
    [25, 'pengu'],
    [26, 'meteora'],
    [21, 'superteam'],
    [20, 'kumeka-team'],
    [19, 'dogwifhat'],
  ]) {
    await tap('#gear')
    await page.locator('[data-item=' + id + ']').tap()
    await wait('rarity', 'Character ' + characterNumber(id) + ' of ' + catalog.characters.length)
    await page.locator('#resume').tap()
    await page.locator('#settings').waitFor({ state: 'hidden' })
    assert.equal(farm.toString('ascii', 424, 427), 'WD2')
    assert.equal(farm[427], hero)
    outfits[Math.floor((hero - 19) / 3)] |= 17 << (((hero - 19) % 3) * 10)
    assert.deepEqual(
      [412, 416, 420].map((offset) => farm.readUInt32LE(offset)),
      outfits,
    )
    assert.equal(await page.locator('#gear').getAttribute('data-current'), id)
  }
  await tap('#gear')
  await page.locator('[data-item=sol]').tap()
  await page.locator('[data-slot=hats]').tap()
  await page.locator('[data-item=sprout]').tap()
  await page.locator('#resume').tap()
  await page.locator('#review').waitFor()
  assert.match(await page.locator('#shopping-list').textContent(), /Sol · 0\.5 SOL.*Sprout Cap · 0\.001 SOL/)
  assert.equal(await page.locator('#confirm').textContent(), 'Mint · 0.501 SOL')
  await page.screenshot({ path: 'test-results/nft-confirm.png' })
  await tap('#confirm')
  await page.locator('#settings').waitFor({ state: 'hidden' })
  assert.equal(owned, true)
  assert.equal(farm[427], 6)
  assert.equal(farm.readUInt32LE(392) >>> 20, 19)
  assert.deepEqual(
    [412, 416, 420].map((offset) => farm.readUInt32LE(offset)),
    outfits,
  )
  await page.evaluate(() => {
    for (const key of Object.keys(localStorage))
      if (key.startsWith('pocket-harvest.wardrobe.')) localStorage.removeItem(key)
  })
  await wait('total', 16)
  await page.reload()
  await page.locator('#wallet.linked').waitFor({ state: 'visible' })
  assert.equal(await page.locator('#gear').getAttribute('data-current'), 'sol')
  await wait('total', 16)
  await tap('#gear')
  await tap('[data-slot=hats]')
  assert.equal(await page.locator('[data-item=sprout]').getAttribute('aria-pressed'), 'true')
  const savedRevision = farm.readUInt32LE(73)
  await tap('#resume')
  await page.locator('#settings').waitFor({ state: 'hidden' })
  assert.equal(farm.readUInt32LE(73), savedRevision)
  const beforeReconnect = approvals
  await page.context().setOffline(true)
  await page.locator('#connection[open]').waitFor()
  await Promise.all([page.waitForEvent('load'), page.context().setOffline(false)])
  await page.locator('#wallet.linked').waitFor()
  assert.equal(approvals, beforeReconnect)
  assert.equal(farm.readUInt32LE(73), savedRevision)
  assert.equal(await page.locator('#gear').getAttribute('data-current'), 'sol')
  console.log('Offline recovery without another signature or duplicated action OK')
  // The saved WD2 preference cannot authorize a transferred skin.
  const solAsset = assets.get('sol')
  assets.delete('sol')
  await page.reload()
  await page.locator('#wallet.linked').waitFor()
  assert.equal(await page.locator('#gear').getAttribute('data-current'), 'duck')
  assets.set('sol', solAsset)
  await tap('#gear')
  await page.locator('[data-item=loader]').tap()
  await wait('resume', '0 / ' + proposal.skins.loader.trucks + ' trucks')
  assert.ok(await page.locator('#resume').isDisabled())
  farm.writeUInt16LE(proposal.skins.loader.trucks, 183)
  await page.reload()
  await page.locator('#wallet.linked').waitFor()
  await tap('#gear')
  await page.locator('[data-item=loader]').tap()
  await wait('resume', 'Claim NFT')
  await page.locator('#resume').tap()
  await page.locator('#back').tap()
  await page.locator('#review').waitFor({ state: 'hidden' })
  await wait('resume', 'Claim NFT')
  await page.locator('#resume').tap()
  await page.locator('#confirm').tap()
  await page.locator('#settings').waitFor({ state: 'hidden' })
  assert.equal(farm[427], 27)
  assert.equal(checkpoints, 1, 'Only claiming Loader requests a checkpoint')
  await tap('#gear')
  await page.locator('[data-item=sol]').tap()
  await page.locator('#resume').tap()
  await page.locator('#settings').waitFor({ state: 'hidden' })
  // A settled 14-order Valley profile can travel without another wallet approval.
  farm.writeUInt32LE(14, 81)
  farm.writeUInt32LE(672, 77)
  farm[476] = 1
  farm.writeBigUInt64LE(441n, 478)
  await page.reload()
  await page.locator('#wallet.linked').waitFor({ state: 'visible' })
  await tap('#mode-button')
  await tap('.destination:last-child')
  await wait('mode-go', 'Visit Potato Hills')
  await page.screenshot({ path: 'test-results/travel.png', animations: 'disabled' })
  await tap('#mode-go')
  await wait('mode-progress', '0 / 20')
  await wait('total', 672)
  await wait('need', 4)
  await page.locator('#order.potatoes').waitFor()
  await page.screenshot({ path: 'test-results/hills.png' })
  await tap('#mode-button')
  assert.equal(await page.locator('#weekly-tab').count(), 0)
  await tap('#mode-close')
  await page.locator('#modes').waitFor({ state: 'hidden' })
  // Target a ripe potato to the right of the map button.
  await page.locator('#game').tap({ position: { x: 82, y: 210 } })
  await new Promise((resolve, reject) => {
    const deadline = Date.now() + 14000
    function check() {
      if (farm[285] >= 4) return resolve()
      if (Date.now() > deadline) return reject(Error('Harvested ' + farm[285] + ' potatoes'))
      setTimeout(check, 100)
    }
    check()
  })
  await page.screenshot({ path: 'test-results/hills-garden.png' })
  await tap('#order')
  await wait('total', 696)
  await wait('mode-progress', '1 / 20')
  await wait('need', 2)
  assert.equal(await page.locator('#order').getAttribute('aria-label'), '2 potatoes left')
  assert.ok(!(await page.locator('#account').isVisible()))
  await page.locator('#mode-button').tap()
  await page.locator('#modes[open]').waitFor()
  assert.equal(await page.locator('#mode-stat').textContent(), '459 XP')
  await page.screenshot({ path: 'test-results/hills-goals.png', animations: 'disabled' })
  await tap('.destination:first-child')
  await wait('mode-go', 'Visit Carrot Valley')
  await tap('#mode-go')
  await wait('mode-progress', '50 / 50')
  await wait('total', 696)
  assert.equal(farm[475], 0)
  console.log('Locked farm, travel, crop OK')
  await tap('#wallet')
  await wait('farm-coins', '696 coins')
  const beforeHide = farm.readUInt32LE(73)
  await wait('sign-status', 'Saved on MagicBlock')
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('pagehide'))
    window.dispatchEvent(new Event('pagehide'))
    delete document.hidden
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await page.reload()
  await page.locator('#wallet.linked').waitFor()
  await wait('total', 696)
  assert.equal(checkpoints, 1)
  assert.ok(solanaFarm.readUInt32LE(73) < beforeHide)
  assert.equal(farm.readUInt32LE(73), beforeHide)
  assert.equal(delegated, true)
  assert.equal(approvals, 5)
  console.log('Page hide and reload resume the ER farm without checkpointing OK')
  await tap('#wallet')
  await wait('hire-price', '500 coins')
  assert.ok(await page.locator('#helper-art canvas').isVisible())
  await page.screenshot({ path: 'test-results/my-farm.png', animations: 'disabled' })
  await page.locator('#farmhand').tap()
  await wait('total', 196)
  await tap('#wallet')
  await wait('hire-title', 'On shift')
  assert.ok(await page.locator('#farmhand').isDisabled())
  await tap('#wallet-back')
  await page.locator('#account').waitFor({ state: 'hidden' })
  console.log('Farmhand price, hire, persistence and close controls OK')
  // Start the independent production fixtures without an automated garden.
  farm[87] = 0
  farm.writeUInt32LE(20, 280)
  farm[477] = 1
  farm[486 + 20] = 2 // Two imported wheat for exactly one order.
  await page.reload()
  await page.locator('#wallet.linked').waitFor({ state: 'visible' })
  await page.locator('#mode-button').tap()
  await page.locator('#map-pages button:nth-child(2)').tap()
  await tap('.destination[aria-label="Sunny Coop"]')
  await wait('mode-go', 'Visit Sunny Coop')
  await page.screenshot({ path: 'test-results/coop-map.png', animations: 'disabled' })
  await tap('#mode-go')
  await wait('mode-progress', '0 / 40')
  await page.screenshot({ path: 'test-results/farm-3.png' })
  assert.ok(await page.locator('#work-next').isHidden())
  assert.ok(await page.locator('#work-list').isHidden())
  await page.waitForTimeout(600)
  await page.locator('#bag-count').filter({ hasText: '🌾' }).waitFor()
  await page.waitForTimeout(1500)
  await tap('#trough-label')
  await wait('work-stock', 'Hens are laying')
  await wait('work-stock', 'Walk over eggs')
  await page.waitForTimeout(450)
  await page.screenshot({ path: 'test-results/eggs.png' })
  await page.touchscreen.tap(104, 522)
  await page.locator('#bag-count').filter({ hasText: '🥚 1/10' }).waitFor()
  // The camera pans to keep the upgrade pads visible. Follow the row of
  // nests instead of tapping a stale coordinate beyond the fence.
  await page.waitForTimeout(1150)
  await page.keyboard.down('d')
  await page.locator('#bag-count').filter({ hasText: '🥚 2/10' }).waitFor()
  await page.keyboard.up('d')
  // Hold a tap on the moving order while the camera catches up.
  const order = await page.locator('#order').boundingBox()
  await page.mouse.move(order.x + order.width / 2, order.y + order.height / 2)
  await page.mouse.down()
  await page.waitForTimeout(240)
  await page.mouse.up()
  await wait('total', 220)
  await wait('mode-progress', '2 / 40')
  assert.equal(farm[486 + 22], 0)
  assert.equal(farm.readUInt32LE(486 + 4), 1)
  await tap('#order')
  await page.waitForTimeout(1600)
  assert.equal(farm.readUInt32LE(486 + 4), 1)
  await page.locator('#mode-button').tap()
  assert.equal(await page.locator('#weekly-tab').count(), 0)
  await tap('#mode-close')
  await wait('total', 220)
  if (process.env.ALL_ISLANDS)
    for (let i = 3; i < 10; i++) {
      const offset = 486 + stageSize * (i - 2)
      // Carry goods from both gardens and the coop across all production zones.
      farm[86] = 8
      farm[285] = 7
      // Move off the egg stall before refilling the bag to avoid another sale.
      farm.fill(0, 486 + 73, 486 + 85)
      farm[486 + 20 + 2] = 5
      farm[offset - stageSize + 86] = 1
      farm[offset] = 100
      await page.reload()
      await page.locator('#wallet.linked').waitFor({ state: 'visible' })
      await page.locator('#mode-button').tap()
      await page.locator('#map-pages button:nth-child(' + (Math.floor(rank(i) / 2) + 1) + ')').tap()
      await page.locator('.destination[aria-label="' + farms[i] + '"]').tap()
      await wait('mode-go', 'Visit ' + farms[i])
      await tap('#mode-go')
      await page.locator('#modes').waitFor({ state: 'hidden' })
      await page.locator('#work-stock').waitFor()
      assert.equal(farm[475], i)
      assert.ok(await page.locator('#truck-button').isVisible())
      await page
        .locator('#bag-count')
        .filter({ hasText: /🥕 8.*🥔 7.*🥚 5/ })
        .waitFor()
      if (i === 4) {
        assert.match(await page.locator('[data-site="station-2"]').innerText(), /3 wheat → 1 flour/)
        await wait('need', '🥣 2')
        assert.equal(await page.locator('#order').getAttribute('aria-label'), 'Flour × 2')
      }
      assert.equal(
        await page.locator('#work button, #work-menu, #work-list, #work-shop, #work-next').count(),
        0,
      )
      assert.equal(await page.locator('#site-tags .site-tag.build').count(), upgrades[i].length)
      for (const [j, [, , price]] of upgrades[i].entries()) {
        if (!openPad(i, j)) {
          assert.ok(await page.locator('[data-site="pad-' + j + '"]').isHidden())
          continue
        }
        assert.match(
          await page.locator('[data-site="pad-' + j + '"]').getAttribute('aria-label'),
          new RegExp(price + ' coins$'),
        )
      }
      await page.screenshot({ path: 'test-results/farm-' + (i + 1) + '.png' })
      await tap('#mode-button')
      await wait('mode-note', hints[i])
      await page.screenshot({ path: 'test-results/map-' + (i + 1) + '.png', animations: 'disabled' })
      await tap('#mode-close')
    }
  console.log('Production farm, feeding, egg sale OK')
  await tap('#wallet')
  assert.ok(await page.locator('#farmhand').isHidden())
  await page.screenshot({ path: 'test-results/manage.png', animations: 'disabled' })
  const previousZone = farm[475]
  await page.getByRole('button', { name: 'Disconnect this tab' }).tap()
  await wait('sign-title', 'Waddle Farm')
  assert.equal(delegated, true)
  assert.equal(checkpoints, 1)
  assert.equal(await page.evaluate(() => sessionStorage.getItem('pocket-harvest.devnet.session')), null)
  await tap('#restore-farm')
  await page.locator('.wallet-choice.available').tap()
  await page.locator('#wallet.linked').waitFor()
  assert.equal(farm[475], previousZone)
  assert.equal(approvals, 6)
  assert.equal(checkpoints, 1)
  await tap('#wallet')
  await tap('#connect')
  await page.locator('#wallet:not(.linked)').waitFor({ state: 'visible' })
  assert.equal(delegated, false)
  assert.equal(approvals, 6)
  assert.equal(checkpoints, 1)
  await wait('sign-title', 'Waddle Farm')
  // An external wallet browser follows the restore link without granting a tutorial delivery.
  await page.evaluate(() => localStorage.clear())
  // Force a new document even when the previous page differs only by its hash.
  restoreUrl.searchParams.set('external', '1')
  await page.goto(restoreUrl.href)
  await wait('sign-title', 'Restore my farm')
  assert.equal(await page.evaluate(() => sessionStorage.getItem('pocket-harvest.delivery')), null)
  await page.locator('#wallet-back').tap()
  await wait('sign-title', 'Waddle Farm')
  const restoredZone = farm[475]
  await page.locator('#restore-farm').tap()
  await page.locator('.wallet-choice.available').tap()
  await page.locator('#wallet.linked').waitFor()
  assert.ok(await page.locator('#account').isHidden())
  assert.equal(await page.locator('#gear').getAttribute('data-current'), 'sol')
  assert.equal(farm[475], restoredZone)
  assert.equal(approvals, 7)
  assert.deepEqual(errors, [])
  console.log('Wallet onboarding, mint, reload and session-signed exit OK')
} finally {
  await browser.close()
  await vite?.close()
}
