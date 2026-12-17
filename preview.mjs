import { chromium } from 'playwright'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1300, height: 793 } })
  await page.goto(new URL('./preview/compare.html', import.meta.url).href)
  await page.screenshot({ path: 'preview/comparison.png' })
} finally {
  await browser.close()
}
