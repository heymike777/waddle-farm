import { defineConfig } from 'vite'
import { createClient } from '@libsql/client'
import { game } from './server/game.js'

function localFarm(server) {
  const db = createClient({ url: ':memory:' })
  server.middlewares.use('/api/farm', game(db))
  server.httpServer?.once('close', () => db.close())
}

export default defineConfig({
  plugins: [
    {
      name: 'local-farm',
      configureServer: localFarm,
      configurePreviewServer: localFarm,
    },
  ],
})
