// One real-time shift on the built game. No RPC, clock override or worker simulation.
import { chromium } from 'playwright'
import { preview } from 'vite'
import { route } from '../src/estate.js'
import { farms, openPad, upgrades } from '../src/chapter.js'
import { isHire, gardenHire, helperSlot, shiftSeconds } from '../src/economy.js'
import { imports, quote, source } from '../src/supply.js'
import { localFarm } from '../src/local-farm.js'
import assert from 'node:assert/strict'
// --mill checks the same mill without the downstream bakery taking flour.
const millOnly = process.argv.includes('--mill')
const minutes = millOnly ? 2 : 10
const server = await preview({
  build: { outDir: process.env.SHIFT_DIST || 'dist' },
  preview: { host: '127.0.0.1', port: 5253 },
})
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'warning') console.log(m.text().slice(0, 120))
  })
  let db
  localFarm({ getItem: () => db ?? null, setItem: (_, v) => (db = v) })
  const p = JSON.parse(db)
  p.frontier = 9
  p.fields[0].inventory = 0
  const start = Math.floor(Date.now() / 1000),
    end = start + shiftSeconds
  const wages = p.fields.map((f, i) => {
    if (millOnly && i !== 4 && i !== 8) return 0
    f.until = Array(Math.max(6, upgrades[i].length)).fill(end)
    if (i < 2) {
      f.ready.fill(0)
      f.worker = true
      return gardenHire[i]
    }
    let cost = 0
    if (imports(i).length) {
      cost += quote(i, f.depot, 4, start)
      f.depot.until = end
    }
    for (const [j, [, , price]] of upgrades[i].entries())
      if (openPad(i, j) && isHire(i, j)) {
        f.upgrades[j] = 1
        cost += price
      }
    if (i === 8) f.flags = 17
    f.handTimes = [0, 0]
    if (helperSlot[i] >= 0) f.assistant = { at: start, stock: Array(12).fill(0) }
    return cost
  })
  await page.addInitScript((p) => {
    const k = 'pocket-harvest.local.v1'
    localStorage[k] = JSON.stringify(p)
    window.earnings = p.fields.map(() => 0)
    window.delivered = p.fields.map(() => Array(14).fill(0))
    window.fpsCount = 0
    requestAnimationFrame(function tick() {
      window.fpsCount++
      requestAnimationFrame(tick)
    })
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === k) {
        const n = JSON.parse(value)
        const delta = n.fields.reduce((sum, f, i) => sum + f.coins - p.fields[i].coins, 0)
        const zone = n.fields.findIndex((f, i) => f.sales > p.fields[i].sales)
        if (delta > 0 && zone >= 0) window.earnings[zone] += delta
        for (const [i, f] of n.fields.entries()) {
          const prev = p.fields[i].depot
          if (prev.load > f.depot.load) window.delivered[i][prev.id] += prev.load - f.depot.load
        }
        p = n
      }
      return set.call(this, key, value)
    }
  }, p)
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('#wallet.linked').waitFor()
  console.log('started', new Date(), wages)
  for (let j = 1; j <= minutes; j++) {
    await page.waitForTimeout(Math.max(0, (start + j * 60) * 1000 - Date.now()))
    const sample = await page.evaluate(() => {
      const p = JSON.parse(localStorage['pocket-harvest.local.v1'])
      return {
        rev: p.rev,
        frames: window.fpsCount,
        gross: window.earnings,
        delivered: window.delivered,
        coins: p.fields.reduce((n, f) => n + f.coins, 0),
        sales: p.fields.map((f) => f.sales),
        paused: document.querySelector('#account').open,
      }
    })
    console.log(j, JSON.stringify({ ...sample, delivered: undefined }))
    assert.ok(!sample.paused)
    if (j === minutes && millOnly) {
      console.log('Wheat delivered to mill', sample.delivered[4][0])
      assert.ok(sample.delivered[4][0] && sample.sales[4])
    } else if (j === minutes) {
      const exports = route.map(() => 0)
      for (const i of route)
        for (const id of imports(i)) {
          const n = sample.delivered[i][id]
          assert.ok(n > 0, farms[i] + ' missing input ' + id)
          exports[source(id)] += n
        }
      const payroll = wages.reduce((a, b) => a + b, 0)
      console.table(
        route.map((i) => ({
          zone: farms[i],
          orders: sample.sales[i],
          sales: sample.gross[i],
          wages: wages[i],
          unitsToOtherFarms: exports[i],
        })),
      )
      console.log({ payroll, net: sample.coins - payroll, share: payroll / sample.coins })
      assert.equal(
        sample.coins,
        sample.gross.reduce((a, b) => a + b, 0),
      )
      for (const i of route) assert.ok(sample.sales[i] || exports[i], farms[i] + ' idle')
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
