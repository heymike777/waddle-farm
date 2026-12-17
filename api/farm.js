import { createClient } from '@libsql/client/web'
import { game } from '../server/game.js'

let handle
export default function farm(req, res) {
  handle ??= game(
    createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN }),
  )
  return handle(req, res)
}
