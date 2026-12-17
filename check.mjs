import { chromium } from 'playwright'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  const folder = process.argv[2] || 'preview'
  await page.setViewportSize({ width: 948, height: 1659 })
  await page.goto(process.env.FARM_URL || 'http://127.0.0.1:5183')
  await page.waitForTimeout(2550)
  await page.screenshot({ path: folder + '/concept-view.png' })
  await page.screenshot({ path: folder + '/detail.png', clip: { x: 270, y: 500, width: 420, height: 610 } })
  for (const [name, width, height] of [
    ['portrait', 405, 842],
    ['farm', 1440, 900],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(850)
    await page.screenshot({ path: folder + '/' + name + '.png' })
  }
  if (errors.length) throw Error(errors.join('\n'))
} finally {
  await browser.close()
}
