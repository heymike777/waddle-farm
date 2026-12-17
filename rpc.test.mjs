import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'vite'
import { base, farmFor, rollup, sessionSigner, storeFor } from './src/chain.js'

test('Vite exposes only the public RPC and Node routes farm and store reads to the private RPC', async (t) => {
  const frontend = 'https://browser.example.invalid/devnet?key=public-test'
  const backend = 'https://node.example.invalid/devnet?key=private-test'
  for (const [key, value] of Object.entries({ FRONTEND_RPC_URL: frontend, BACKEND_RPC_URL: backend })) {
    const original = process.env[key]
    process.env[key] = value
    t.after(() => {
      if (original === undefined) delete process.env[key]
      else process.env[key] = original
    })
  }
  const { backendRpc } = await import('./scripts/backend-rpc.mjs')
  assert.ok(backendRpc === backend)
  assert.equal(base, 'https://api.devnet.solana.com')
  const [{ output }] = await build({
    logLevel: 'silent',
    build: {
      write: false,
      lib: { entry: 'src/chain.js', formats: ['es'] },
      rolldownOptions: { external: ['@solana/kit', '@noble/curves/ed25519.js', 'bs58'] },
    },
  })
  const code = output.map((chunk) => chunk.code).join('')
  assert.ok(code.includes(frontend))
  assert.ok(code.includes(rollup))
  assert.ok(!/BACKEND_RPC_URL|node\.example\.invalid|private-test/.test(code))

  const { wallet } = sessionSigner()
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    const { method } = JSON.parse(opts.body)
    assert.ok(url === backend)
    calls.push(method)
    return Response.json({ result: method === 'getAccountInfo' ? { value: null } : [] })
  })
  const farm = await farmFor(wallet, backendRpc)
  const store = await storeFor(wallet, backendRpc)
  await assert.rejects(farm.open(), /First delivery required/)
  assert.deepEqual(await store.owned(), [])
  assert.deepEqual(calls, ['getAccountInfo', 'getProgramAccounts'])
})
