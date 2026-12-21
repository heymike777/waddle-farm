import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { slots, catalog } from '../src/catalog.js'
const vite = await createServer({ server: { host: '127.0.0.1', port: 5194 } })
await vite.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  // Render the catalogue independently of RPC, accounts and gameplay.
  await page.route(vite.resolvedUrls.local[0], (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }),
  )
  await page.goto(vite.resolvedUrls.local[0])
  const root = 'https://pocket-harvest-tau.vercel.app/'
  mkdirSync('public/nft', { recursive: true })
  for (const slot of [...slots, 'characters']) {
    for (const item of catalog[slot].filter((i) =>
      process.argv.includes('--skins')
        ? slot === 'characters' && i.id !== 'duck'
        : slot === 'characters' || i.price,
    )) {
      const id = item.id === 'duck' ? 'collection' : item.id
      const name = id === 'collection' ? 'Pocket Harvest' : item.name
      const png = await page.evaluate(
        async ([slot, id]) => {
          const { studio } = await import('/src/studio.js')
          await (await import('/src/valley.js')).loadValley()
          const { WebGLRenderer } = await import('/node_modules/three/build/three.module.js')
          window.art ??= studio(new WebGLRenderer({ alpha: true }), document.createElement('canvas'), 512)
          const card = window.art.thumbnail(slot, id)
          const canvas = document.createElement('canvas')
          canvas.width = canvas.height = 512
          const ctx = canvas.getContext('2d')
          const bg = ctx.createRadialGradient(246, 175, 48, 256, 240, 365)
          bg.addColorStop(0, '#fffde4')
          bg.addColorStop(1, '#ffb44d')
          ctx.fillStyle = bg
          ctx.fillRect(0, 0, 512, 512)
          const h = 432,
            w = (h * card.width) / card.height
          ctx.shadowColor = '#99462255'
          ctx.shadowBlur = 15
          ctx.shadowOffsetY = 12
          ctx.translate(0, 512)
          ctx.scale(1, -1)
          ctx.drawImage(card, (512 - w) / 2, 40, w, h)
          return canvas.toDataURL()
        },
        [slot, item.id],
      )
      const image = root + 'nft/' + id + '.png'
      const metadata = {
        name,
        description: 'Pocket Harvest wardrobe on Solana Devnet.',
        image,
        external_url: root,
        attributes:
          id === 'collection'
            ? []
            : [
                { trait_type: 'Slot', value: slot },
                { trait_type: 'Rarity', value: item.rarity },
              ],
        properties: { category: 'image', files: [{ uri: image, type: 'image/png' }] },
      }
      writeFileSync('public/nft/' + id + '.json', JSON.stringify(metadata, null, 2) + '\n')
      writeFileSync('public/nft/' + id + '.png', Buffer.from(png.split(',')[1], 'base64'))
    }
  }
} finally {
  await browser.close()
  await vite.close()
}
