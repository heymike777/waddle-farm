import { chromium } from 'playwright'
import { createServer } from 'vite'
import { ed25519 } from '@noble/curves/ed25519.js'
import bs58 from 'bs58'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'

mkdirSync('test-results', { recursive: true })
const local = process.env.FARM_TEST_URL
const vite = local ? null : await createServer({ server: { host: '127.0.0.1', port: 5191 } })
await vite?.listen()
const url = local || vite.resolvedUrls.local[0]
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  page.on('response', (r) => {
    if (r.url().includes('/api/farm')) console.log(JSON.parse(r.request().postData()).op, r.status())
  })
  const { secretKey, publicKey } = ed25519.keygen()
  const address = bs58.encode(publicKey)
  let approvals = 0
  await page.exposeFunction('approve', (data) => {
    const msg = Buffer.from(data)
    assert.ok(
      msg
        .toString()
        .startsWith(new URL(url).host + ' wants you to sign in with your Solana account:\n' + address + '\n'),
    )
    if (!approvals++) return null
    return Array.from(ed25519.sign(msg, secretKey))
  })
  await page.addInitScript((address) => {
    localStorage.setItem('pocket-harvest.wardrobe.v1', JSON.stringify({ coins: 999999, owned: ['crown'] }))
    if (!sessionStorage.getItem('wallet-available')) return
    window.addEventListener('wallet-standard:app-ready', ({ detail }) => {
      const account = { address, chains: ['solana:mainnet'], features: ['solana:signMessage'] }
      detail.register({
        name: 'Test wallet',
        chains: account.chains,
        features: {
          'standard:connect': { connect: async () => ({ accounts: [account] }) },
          'solana:signMessage': {
            signMessage: async ({ message }) => {
              const signed = await window.approve(Array.from(message))
              if (!signed) throw Error('Cancelled')
              return [{ signature: Uint8Array.from(signed) }]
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
  const tap = (selector) => page.locator(selector).tap({ force: true })
  await page.goto(url)
  await page.locator('#wallet').waitFor({ state: 'visible' })
  await wait('total', 0)
  assert.equal(approvals, 0)
  await tap('#order')
  await wait('sign-title', 'First delivery complete!')
  await page.locator('#connect').waitFor({ state: 'visible' })
  await wait('total', 16)
  await page.keyboard.press('Escape')
  assert.ok(await page.locator('#account').isVisible())
  await page.screenshot({ path: 'test-results/signin.png' })
  await tap('#connect')
  const link = new URL(await page.locator('#wallets a').getAttribute('href'))
  assert.equal(link.origin, 'https://phantom.com')
  const target = new URL(decodeURIComponent(link.pathname.slice('/ul/browse/'.length)))
  assert.equal(target.origin, new URL(url).origin)
  assert.match(target.hash, /^#trial=[0-9a-f]{64}$/)
  await page.context().clearCookies()
  await page.evaluate(() => sessionStorage.setItem('wallet-available', 'yes'))
  await page.goto(target.href)
  await page.reload()
  await page.locator('#connect').waitFor({ state: 'visible' })
  await wait('sign-title', 'First delivery complete!')
  await tap('#connect')
  await page.waitForFunction(() => document.querySelector('#sign-status').textContent.includes('try again'))
  await tap('#connect')
  await page.locator('#wallet.linked').waitFor({ state: 'visible' })
  await wait('total', 16)
  await wait('need', 2)
  await page.screenshot({ path: 'test-results/linked.png' })
  await tap('#gear')
  await tap('[data-item=sol]')
  await tap('[data-slot=hats]')
  await tap('[data-item=sprout]')
  await tap('#resume')
  await tap('#confirm')
  await wait('total', 8)
  await page.reload()
  await page.locator('#wallet.linked').waitFor({ state: 'visible' })
  assert.equal(await page.locator('#gear').getAttribute('data-current'), 'sol')
  await wait('total', 8)
  await page.keyboard.down('KeyW')
  await page.keyboard.down('KeyA')
  await page.waitForTimeout(430)
  await page.keyboard.up('KeyA')
  await page.waitForTimeout(1900)
  await page.keyboard.up('KeyW')
  await page.screenshot({ path: 'test-results/signed-harvest.png' })
  await tap('#order')
  await wait('total', 16)
  await wait('need', 3)
  await page.reload()
  await page.locator('#wallet.linked').waitFor({ state: 'visible' })
  await wait('total', 16)
  await wait('need', 3)
  await tap('#wallet')
  await tap('#connect')
  await page.locator('#wallet:not(.linked)').waitFor({ state: 'visible' })
  await tap('#wallet')
  await tap('#connect')
  await page.locator('#wallet.linked').waitFor({ state: 'visible' })
  await wait('total', 16)
  await wait('need', 3)
  assert.deepEqual(errors, [])
  console.log('Wallet onboarding, account purchase, sale, reload and returning login OK')
} finally {
  await browser.close()
  await vite?.close()
}
