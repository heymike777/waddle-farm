import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { catalog } from './src/catalog.js'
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
  assert.match(await page.locator('#game').getAttribute('aria-label'), /Harvest carrots/)
  const gear = page.getByRole('button', { name: 'Wardrobe', exact: true })
  const dog = page.getByRole('button', { name: 'BONK Dog' })
  const duck = page.getByRole('button', { name: 'Duckling' })
  const resume = page.getByRole('button', { name: 'Save & play' })
  assert.equal(await gear.getAttribute('data-current'), 'duck')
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
  await gear.click()
  assert.equal(await duck.getAttribute('aria-pressed'), 'true')
  const distinct = await page
    .locator('.choices canvas')
    .evaluateAll((cards) => new Set(cards.map((card) => card.toDataURL())).size)
  assert.equal(distinct, catalog.characters.length, 'Each character should have a unique portrait')
  await dog.click()
  assert.equal(await dog.getAttribute('aria-pressed'), 'true')
  await shot('characters')
  await resume.click()
  await frames(4)
  assert.equal(await page.locator('#total').textContent(), '16')
  assert.equal(await page.locator('#need').textContent(), '2')
  await shot('bonk-loaded')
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
  assert.equal(await gear.getAttribute('data-current'), 'bonk')
  await shot('bonk-mobile')
  await page.locator('#order').tap({ force: true })
  await wait('total', 52)
  await wait('need', 2)
  await shot('touch')
  await page.waitForTimeout(720)
  await page.touchscreen.tap(69, 164)
  await page.waitForTimeout(3200)
  await shot('touchLoaded')
  await gear.tap()
  await duck.tap()
  await resume.tap()
  assert.equal(await gear.getAttribute('data-current'), 'duck')
  await page.locator('#order').tap({ force: true })
  await wait('total', 60)
  await page.mouse.move(171, 580)
  await page.mouse.down()
  await page.mouse.move(86, 502, { steps: 4 })
  await page.waitForTimeout(410)
  await page.mouse.up()
  await shot('drag')
  assert.equal(errors.length, 0)
  console.log('Touch sale OK')
  const choose = async (slot, id) => {
    await page.locator('[data-slot="' + slot + '"]').tap()
    await page.locator('[data-item="' + id + '"]').tap()
  }
  await gear.tap()
  await choose('effects', 'rainbow')
  assert.ok(await page.locator('#resume').isDisabled())
  await page.keyboard.press('Escape')
  await wait('total', 60)
  await gear.tap()
  await dog.tap()
  await choose('hats', 'sprout')
  await choose('backpacks', 'ladybug')
  await choose('glasses', 'round')
  await choose('effects', 'spark')
  assert.ok(await page.locator('#resume').isDisabled())
  await choose('hats', 'straw')
  await choose('backpacks', 'orbit')
  await resume.tap()
  await wait('total', 60)
  await frames(5)
  await shot('outfit')
  await page.reload()
  await frames(5)
  await wait('total', 60)
  await gear.tap()
  await page.locator('[data-slot=hats]').tap()
  assert.equal(await page.locator('[data-item=straw]').getAttribute('aria-pressed'), 'true')
  await page.locator('[data-slot=characters]').tap()
  await duck.tap()
  await choose('hats', 'straw')
  await choose('backpacks', 'crate')
  await resume.tap()
  await wait('total', 60)
  assert.equal(await gear.getAttribute('data-current'), 'duck')
  assert.deepEqual(errors, [])
  console.log('Offline wardrobe, restore and free accessories OK')
  await gear.tap()
  await page.getByRole('button', { name: 'Jupiter Cat' }).tap()
  await frames(6)
  await shot('jupiter-mobile')
  await page.locator('[data-slot=backpacks]').tap()
  assert.equal(await page.locator('[data-item=orbit]').getAttribute('aria-pressed'), 'true')
  await resume.tap()
  await page.reload()
  await frames(6)
  assert.equal(await gear.getAttribute('data-current'), 'jupiter')
  await shot('jupiter-farm')
  await page.locator('#order').tap({ force: true })
  await wait('total', 76)
  await wait('need', 2)
  assert.deepEqual(errors, [])
  console.log('Jupiter Cat selection, default pack and touch sale OK')
  await page.setViewportSize({ width: 320, height: 568 })
  for (const id of ['stitches', 'sol', 'blaze', 'oracle']) {
    await gear.tap()
    const card = page.locator('[data-collection="Danger Valley Ducks"][data-item="' + id + '"]')
    assert.ok(
      await card.evaluate((node) => {
        const rect = node.getBoundingClientRect()
        const grid = node.parentElement.getBoundingClientRect()
        return (
          rect.left >= grid.left &&
          rect.right <= grid.right &&
          rect.top >= grid.top &&
          rect.bottom <= grid.bottom
        )
      }),
      id + ' must fit on screen',
    )
    await card.tap()
    await wait('rarity', 'Danger Valley Ducks')
    if (id === 'sol') await choose('hats', 'straw')
    if (id === 'oracle') await choose('backpacks', 'orbit')
    await resume.tap()
    assert.equal(await gear.getAttribute('data-current'), id)
    await wait('total', 76)
    await frames(3)
  }
  await page.reload()
  await frames(5)
  assert.equal(await gear.getAttribute('data-current'), 'oracle')
  await gear.tap()
  await page.locator('[data-slot=backpacks]').tap()
  assert.equal(await page.locator('[data-item=orbit]').getAttribute('aria-pressed'), 'true')
  await resume.tap()
  await page.locator('#order').tap({ force: true })
  await wait('total', 92)
  await wait('need', 2)
  assert.deepEqual(errors, [])
  console.log('Danger Valley Ducks selection, reload and touch sale OK')
  await gear.tap()
  await dog.tap()
  await choose('backpacks', 'exchange')
  await wait('item-name', 'Backpack Exchange')
  assert.ok(
    await page
      .locator('#choices')
      .evaluate(
        (grid) => grid.scrollHeight <= grid.clientHeight + 1 && grid.scrollWidth <= grid.clientWidth + 1,
      ),
    'All backpack options must fit the narrow viewport',
  )
  await resume.tap()
  await page.reload()
  await frames(5)
  await wait('total', 92)
  await gear.tap()
  await page.locator('[data-slot=backpacks]').tap()
  assert.equal(await page.locator('[data-item=exchange]').getAttribute('aria-pressed'), 'true')
  await resume.tap()
  await page.locator('#order').tap({ force: true })
  await wait('total', 108)
  assert.deepEqual(errors, [])
  console.log('Backpack Exchange fit, selection, restore and delivery OK')
  for (const id of ['pudgy-blue', 'pudgy-pink']) {
    await gear.tap()
    const card = page.locator('[data-collection="Pudgy Penguins"][data-item="' + id + '"]')
    await card.tap()
    await wait('rarity', 'Pudgy Penguins')
    assert.ok(
      await page
        .locator('#choices')
        .evaluate(
          (grid) => grid.scrollHeight <= grid.clientHeight + 1 && grid.scrollWidth <= grid.clientWidth + 1,
        ),
      'All character cards must fit on a small phone',
    )
    await shot(id)
    if (id === 'pudgy-blue') await choose('glasses', 'round')
    await resume.tap()
    await frames(4)
    assert.equal(await gear.getAttribute('data-current'), id)
  }
  await page.reload()
  await frames(5)
  assert.equal(await gear.getAttribute('data-current'), 'pudgy-pink')
  await gear.tap()
  await page.locator('[data-slot=glasses]').tap()
  assert.equal(await page.locator('[data-item=none]').getAttribute('aria-pressed'), 'true')
  await choose('characters', 'pudgy-blue')
  await page.locator('[data-slot=glasses]').tap()
  assert.equal(await page.locator('[data-item=round]').getAttribute('aria-pressed'), 'true')
  await resume.tap()
  assert.deepEqual(errors, [])
  console.log('Pudgy Penguins selection, mobile fit and independent outfits OK')
  await gear.tap()
  await choose('characters', 'solana')
  await wait('item-name', 'Solana')
  assert.ok(
    await page.locator('#choices button').evaluateAll((buttons) =>
      buttons.every((button) => {
        const label = button.querySelector('span').getBoundingClientRect()
        const bounds = button.getBoundingClientRect()
        return label.left >= bounds.left && label.right <= bounds.right
      }),
    ),
    'Character names must stay inside their cards',
  )
  await shot('solana')
  await resume.tap()
  await page.reload()
  await frames(5)
  assert.equal(await gear.getAttribute('data-current'), 'solana')
  assert.deepEqual(errors, [])
  console.log('Solana mobile fit, selection and restore OK')
} finally {
  await browser.close()
}
