import { chromium } from 'playwright'
import { preview } from 'vite'
import { mkdir } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
const dir = 'test-results/release'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const server = await preview({
  build: { outDir: process.env.RELEASE_DIST || 'dist' },
  preview: { host: '127.0.0.1', port: 5255 },
})
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  deviceScaleFactor: 3,
  isMobile: true,
})
const base = server.resolvedUrls.local[0],
  errors = []
page.setDefaultTimeout(13000)
page.on('pageerror', (e) => {
  errors.push(e.message)
  console.error(e.message)
})
const shot = (name) => page.screenshot({ path: dir + '/' + name + '.png', scale: 'css' })
const tap = (id) => page.locator(id).tap()
const visible = (id) => page.locator(id).waitFor()
try {
  await page.addInitScript(() => {
    window.tones = 0
    const create = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function () {
      window.tones++
      return create.call(this)
    }
  })
  await page.goto(base + '?wallet=devnet')
  await tap('#new-game')
  await visible('#coach')
  await shot('trial')
  assert.match(await page.locator('#coach').innerText(), /Deliver your carrots/)
  await page.waitForFunction(() => window.tones > 2)
  await tap('#options-button')
  await shot('settings')
  await tap('#muted')
  await tap('#hints')
  await tap('#options button')
  await page.goto(base)
  await visible('#wallet.linked')
  assert.ok(await page.locator('#coach').isHidden())
  await tap('#options-button')
  assert.ok(await page.locator('#muted').isChecked())
  await tap('#muted')
  await tap('#hints')
  await tap('#options button')
  await visible('#order.cue')
  await page.locator('#order').tap({ force: true })
  await visible('#crop-cue')
  await shot('crop')
  const cue = await page.locator('#crop-cue').boundingBox()
  assert.ok(cue.x > 0 && cue.x + cue.width < 390)
  assert.match(await page.locator('#coach').innerText(), /2 more carrots/)
  await page.locator('#crop-cue').tap({ force: true })
  await page.waitForFunction(
    () => JSON.parse(localStorage['pocket-harvest.local.v1']).fields[0].inventory > 0,
  )
  await page.evaluate(() => {
    const k = 'pocket-harvest.local.v1',
      p = JSON.parse(localStorage[k])
    p.fields[0].coins = 480
    localStorage[k] = JSON.stringify(p)
  })
  await page.reload()
  await tap('#map-button')
  await tap('#map-key button:nth-child(2)')
  assert.ok(await page.locator('#map-go').isDisabled())
  await tap('#map-close')
  await tap('#land-pad')
  await visible('#opening')
  await page.waitForTimeout(600)
  await shot('opening')
  await tap('#map-button')
  await tap('#map-key button:nth-child(2)')
  await shot('map')
  await tap('#map-go')
  await page.waitForFunction(() => JSON.parse(localStorage['pocket-harvest.local.v1']).active === 1)
  console.log('Hints, audio settings, locked land, celebration and travel OK')
  for (const zone of [1, 2, 5, 9]) {
    if (zone !== 1) {
      await page.evaluate((zone) => {
        const k = 'pocket-harvest.local.v1',
          p = JSON.parse(localStorage[k])
        p.frontier = 9
        p.active = zone
        localStorage[k] = JSON.stringify(p)
      }, zone)
      await page.reload()
    }
    await visible('#wallet.linked')
    await tap('#map-button')
    await tap('#map-store')
    await visible('body.indoors')
    console.log('Warehouse from zone', zone, 'OK')
    if (zone === 1) await shot('warehouse')
  }
  // Serve the very same build through a mocked secure origin. Nothing is sent to production.
  const posts = []
  await page.route('https://farm.test/**', async (route) => {
    const url = new URL(route.request().url())
    if (url.pathname === '/api/events') {
      posts.push(route.request().postDataJSON())
      return route.fulfill({ status: 204 })
    }
    const response = await route.fetch({ url: base + url.pathname.slice(1) })
    await route.fulfill({ response })
  })
  await page.goto('https://farm.test/?demo=1')
  await visible('body.demo')
  await page.evaluate(() => {
    window.dispatchEvent(new ErrorEvent('error', { message: 'must not leave the browser' }))
    window.dispatchEvent(new Event('pagehide'))
  })
  await page.waitForTimeout(300)
  assert.deepEqual(posts, [
    [
      ['demo', 0, 1],
      ['script_error', 0, 1],
    ],
  ])
  await tap('#options-button')
  await tap('#tracking')
  await page.evaluate(() => {
    window.dispatchEvent(new Event('error'))
    window.dispatchEvent(new Event('pagehide'))
  })
  await page.waitForTimeout(300)
  assert.equal(posts.length, 1)
  console.log('Anonymous counters, error redaction and opt-out OK')
  assert.deepEqual(errors, [])
} catch (e) {
  await shot('error')
  throw e
} finally {
  await browser.close()
  await server.close()
}
