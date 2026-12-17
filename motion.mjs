import { chromium } from 'playwright'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 1120 } })
  page.on('pageerror', (err) => console.error(err))
  // Step through input on the game's normal update loop with a repeatable frame period.
  await page.addInitScript(() => {
    let next,
      t = 0
    window.requestAnimationFrame = (fn) => {
      next = fn
      return 1
    }
    window.advance = (count) => {
      if (!t) t = performance.now()
      for (let i = 0; i < count; i++) {
        t += 50
        next(t)
      }
    }
  })
  await page.goto(new URL('./dist/Pocket-Harvest.html', import.meta.url).href)
  const step = async (n) => page.evaluate((n) => window.advance(n), n)
  await step(19)
  await page.screenshot({ path: 'preview/pickup.png' })
  await step(10)
  await page.keyboard.down('KeyD')
  await page.keyboard.down('KeyS')
  await step(4)
  await page.screenshot({ path: 'preview/run.png' })
} finally {
  await browser.close()
}
