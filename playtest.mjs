import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 950, height: 600 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await page.goto(process.env.FARM_URL || new URL('./dist/Pocket-Harvest.html', import.meta.url).href)
  const wait = async (id, value) =>
    page.waitForFunction(
      ([id, value]) => document.getElementById(id).textContent === value,
      [id, String(value)],
      { timeout: 30000 },
    )
  const frames = (n) =>
    page.evaluate(
      (n) =>
        new Promise((resolve) => {
          function tick() {
            if (--n <= 0) resolve()
            else requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        }),
      n,
    )
  const shot = (name) => page.screenshot({ path: 'test-results/' + name + '.png' })
  const order = () => page.locator('#order').click({ force: true })
  await frames(6)
  assert.equal(await page.locator('html').getAttribute('lang'), 'en')
  assert.match(await page.locator('canvas').getAttribute('aria-label'), /Harvest carrots/)
  await shot('start')
  await order()
  await wait('total', 16)
  await frames(6)
  assert.equal(await page.locator('#toast').textContent(), 'Pick 2 more carrots')
  await wait('need', 2)
  await shot('paid')
  await page.mouse.click(331, 94)
  await page.waitForTimeout(3200)
  await shot('carrots')
  await order()
  await wait('total', 24)
  assert.equal(await page.locator('#toast').textContent(), '+8 coins')
  await frames(4)
  await page.keyboard.down('KeyW')
  await page.keyboard.down('KeyA')
  await page.waitForTimeout(425)
  await page.keyboard.up('KeyW')
  await page.keyboard.up('KeyA')
  await frames(9)
  await shot('walk')
  await page.mouse.click(347, 166)
  await page.waitForTimeout(3100)
  await order()
  await wait('total', 36)
  await wait('level', 2)
  assert.equal(await page.locator('#toast').textContent(), 'Backpack upgraded! Carry 6 carrots')
  await wait('need', 5)
  await shot('upgrade')
  console.log('Level 2 after 3 sales. Errors', errors)
  assert.equal(errors.length, 0)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await frames(6)
  await page.locator('#order').tap({ force: true })
  await wait('total', 16)
  await wait('need', 2)
  await shot('touch')
  await page.waitForTimeout(720)
  await page.touchscreen.tap(69, 164)
  await page.waitForTimeout(3200)
  await shot('touchLoaded')
  await page.locator('#order').tap({ force: true })
  await wait('total', 24)
  await page.mouse.move(171, 580)
  await page.mouse.down()
  await page.mouse.move(86, 502, { steps: 4 })
  await page.waitForTimeout(410)
  await page.mouse.up()
  await shot('drag')
  assert.equal(errors.length, 0)
  console.log('Touch sale OK')
} finally {
  await browser.close()
}
