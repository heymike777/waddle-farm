import { chromium } from 'playwright'
import { writeFileSync, mkdirSync } from 'node:fs'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const count = Number(process.argv[2] || 4)
const stride = Number(process.argv[3] || 1)
const dir = 'test-results/take' + count
mkdirSync(dir, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 920 } })
  page.on('pageerror', (err) => console.error(err))
  await page.addInitScript(() => {
    let next,
      t = 0
    window.requestAnimationFrame = (fn) => {
      next = fn
      return 1
    }
    window.frame = (ms, grab) => {
      if (!t) t = performance.now()
      next((t += ms))
      return grab && document.querySelector('canvas').toDataURL('image/jpeg', 0.955).split(',')[1]
    }
  })
  await page.route('**/src/main.js*', async (route) => {
    const res = await route.fetch()
    let body = await res.text()
    if (count !== 4)
      body = body
        .replace('let inventory = 2,', 'let inventory = ' + (count - 2) + ',')
        .replace('capacity = 4,', 'capacity = ' + count + ',')
    await route.fulfill({ response: res, body })
  })
  await page.goto('http://127.0.0.1:5183/')
  await page.evaluate(() => {
    for (let i = 0; i < 32; i++) window.frame(55, false)
  })
  let f = 0,
    keys = ''
  for (const [k, n] of [
    ['', 6],
    ['AW', 16],
    ['A', 3],
    ['D', 16],
    ['A', 13],
    ['SD', 9],
    ['S', 9],
    ['', 26],
  ]) {
    for (const key of keys) if (!k.includes(key)) await page.keyboard.up('Key' + key)
    for (const key of k) if (!keys.includes(key)) await page.keyboard.down('Key' + key)
    keys = k
    for (let i = 0; i < n; i++, f++) {
      const grab = f % stride === 0
      const frame = await page.evaluate((grab) => window.frame(1000 / 30, grab), grab)
      if (grab) writeFileSync(dir + '/' + String(f).padStart(3, '0') + '.jpg', Buffer.from(frame, 'base64'))
    }
  }
  console.log('frames', f)
} finally {
  await browser.close()
}
