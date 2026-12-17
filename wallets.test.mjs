import { test } from 'node:test'
import assert from 'node:assert/strict'
import { walletChoices, gameLink, browseLink } from './src/wallets.js'

const chain = 'solana:devnet'
const sign = 'solana:signTransaction'
function wallet(name, network = chain) {
  return {
    name,
    chains: [network],
    features: {
      'standard:connect': {
        connect: async () => ({ accounts: [{ address: name, chains: [network], features: [sign] }] }),
      },
      [sign]: {
        signTransaction: async (input) => {
          assert.equal(input.account.address, name)
          assert.equal(input.chain, chain)
          return [{ signedTransaction: input.transaction }]
        },
      },
    },
  }
}
test('all four providers and other compatible wallets can sign on Devnet', async () => {
  const list = walletChoices(
    ['Solflare', 'Jupiter Wallet', 'Backpack', 'Phantom', 'Other'].map((name) => wallet(name)),
  )
  assert.deepEqual(
    list.map((c) => c.name),
    ['Phantom', 'Jupiter', 'Solflare', 'Backpack', 'Other'],
  )
  for (const entry of list) {
    const connected = await entry.provider.connect()
    assert.equal(connected.wallet, entry.provider.name)
    const tx = Uint8Array.of(1, 2, 3)
    assert.equal(await connected.sign(tx), tx)
  }
})
test('unsupported providers and accounts cannot sign a Devnet transaction', async () => {
  const missing = wallet('Backpack')
  delete missing.features[sign]
  const wrongAccount = wallet('Solflare', 'solana:mainnet')
  wrongAccount.chains = [chain]
  const choices = walletChoices([missing, wrongAccount, wallet('Jupiter Mobile', 'solana:mainnet')])
  for (const item of choices.filter((b) => ['Backpack', 'Jupiter'].includes(b.name))) {
    assert.ok(item.detected)
    assert.equal(item.provider, undefined)
  }
  await assert.rejects(choices.find((b) => b.name === 'Solflare').provider.connect(), /Devnet/)
})
test('mobile links preserve only the public game path and optional delivery flag', () => {
  const url = new URL('https://farm.example/play/?foo=private#unrelated')
  assert.equal(gameLink(url, false), 'https://farm.example/play/')
  for (const brand of walletChoices([]).filter((b) => b.browse)) {
    const deepLink = new URL(browseLink(brand, gameLink(url, true)))
    assert.equal(deepLink.searchParams.get('ref'), url.origin)
    assert.equal(
      decodeURIComponent(deepLink.pathname.split('/').at(-1)),
      'https://farm.example/play/#delivery',
    )
  }
})
