import { randomBytes, createHash } from 'node:crypto'
import { ed25519 } from '@noble/curves/ed25519.js'
import bs58 from 'bs58'
import { advance, InvalidAction, newFarm, verifyTrial } from './economy.js'

const id = () => randomBytes(32).toString('hex')
const hash = (value) => createHash('sha256').update(value).digest('hex')
const sessionSeconds = 7 * 86400
const schema = [
  'CREATE TABLE IF NOT EXISTS players(wallet TEXT PRIMARY KEY, rev INTEGER NOT NULL, state TEXT NOT NULL, trial TEXT NOT NULL UNIQUE)',
  'CREATE TABLE IF NOT EXISTS trials(id TEXT PRIMARY KEY, started INTEGER NOT NULL, complete INTEGER NOT NULL DEFAULT 0)',
  'CREATE INDEX IF NOT EXISTS trial_time ON trials(started)',
  'CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, wallet TEXT NOT NULL, expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS challenges(id TEXT PRIMARY KEY, wallet TEXT NOT NULL, message TEXT NOT NULL, expires INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires)',
  'CREATE INDEX IF NOT EXISTS challenges_expiry ON challenges(expires)',
]

function key(wallet) {
  if (typeof wallet !== 'string' || wallet.length > 44) throw new InvalidAction()
  const bytes = bs58.decodeUnsafe(wallet)
  if (bytes?.length !== 32) throw new InvalidAction()
  return bytes
}

// The same handler runs in Vercel Functions and the local Vite dev server.
export function game(db) {
  let initialized
  const run = (sql, ...args) => db.execute({ sql, args })
  return async function handle(req, res) {
    const reply = (status, data = {}) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json')
      res.setHeader('Cache-Control', 'private, no-store')
      res.end(JSON.stringify(data))
    }
    try {
      const { host, origin, cookie = '' } = req.headers
      const local = /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)
      const site = (local ? 'http://' : 'https://') + host
      if (req.method !== 'POST' || origin !== site || req.headers['content-type'] !== 'application/json')
        return reply(403)
      if (Number(req.headers['content-length']) > 16384) return reply(413)
      let body = req.body
      if (!body) {
        let data = ''
        for await (const chunk of req) {
          data += chunk
          if (data.length > 16384) return reply(413)
        }
        try {
          body = JSON.parse(data)
        } catch {
          return reply(400)
        }
      }
      if (!body || typeof body !== 'object' || JSON.stringify(body).length > 16384) return reply(400)
      const { op, wallet } = body
      const cookies = []
      const prefix = local ? '' : '__Host-'
      function set(name, value, age) {
        cookies.push(
          prefix +
            name +
            '=' +
            value +
            '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' +
            age +
            (local ? '' : '; Secure'),
        )
        res.setHeader('Set-Cookie', cookies)
      }
      const read = (name) =>
        cookie
          .split(/;\s*/)
          .find((c) => c.startsWith(prefix + name + '='))
          ?.split('=')[1]
      const token = read('farm')
      const ticket =
        typeof body.trial === 'string' && /^[a-f0-9]{64}$/.test(body.trial) ? body.trial : read('trial')
      const trial = hash(ticket || '')
      initialized ??= db.batch(schema, 'write').catch((err) => {
        initialized = undefined
        throw err
      })
      await initialized
      const now = Date.now()
      if (op === 'trial') {
        const row = (
          await run(
            'SELECT started FROM trials WHERE id=? AND complete=0 AND started>?',
            trial,
            now - 86400000,
          )
        ).rows[0]
        if (!row) return reply(409)
        const coins = verifyTrial(row.started, body.actions, now)
        await run('UPDATE trials SET complete=1 WHERE id=?', trial)
        return reply(200, { coins })
      }
      if (op === 'challenge') {
        key(wallet)
        const nonce = id()
        const message = [
          host + ' wants you to sign in with your Solana account:',
          wallet,
          '',
          'Sign in to Pocket Harvest. No transaction or transfer of funds.',
          '',
          'URI: ' + site + '/',
          'Version: 1',
          'Nonce: ' + nonce,
          'Issued At: ' + new Date(now).toISOString(),
          'Expiration Time: ' + new Date(now + 300000).toISOString(),
        ].join('\n')
        const secret = id()
        await db.batch(
          [
            { sql: 'DELETE FROM trials WHERE started <= ?', args: [now - 86400000] },
            { sql: 'DELETE FROM challenges WHERE expires <= ?', args: [now] },
            { sql: 'DELETE FROM sessions WHERE expires <= ?', args: [now] },
            {
              sql: 'INSERT INTO challenges VALUES (?,?,?,?)',
              args: [hash(secret), wallet, message, now + 300000],
            },
          ],
          'write',
        )
        set('challenge', secret, 300)
        return reply(200, { message })
      }
      if (op === 'login') {
        const challenge = read('challenge')
        if (!challenge || typeof body.signature !== 'string' || body.signature.length > 88) return reply(401)
        const publicKey = key(wallet)
        const sig = bs58.decodeUnsafe(body.signature)
        const row = (
          await run(
            'DELETE FROM challenges WHERE id=? AND wallet=? AND expires>? RETURNING message',
            hash(challenge),
            wallet,
            now,
          )
        ).rows[0]
        set('challenge', '', 0)
        if (
          !row ||
          !row.message.startsWith(host + ' ') ||
          sig?.length !== 64 ||
          !ed25519.verify(sig, Buffer.from(row.message), publicKey, { zip215: false })
        )
          return reply(401)
        const next = id()
        const state = newFarm(now, body.freeLook)
        // The ticket carries no account access. A single completed demo can
        // seed at most one wallet, even across simultaneous mobile handoffs.
        await run(
          'INSERT OR IGNORE INTO players SELECT ?,0,?,id FROM trials WHERE id=? AND complete=1 AND started>?',
          wallet,
          JSON.stringify(state),
          trial,
          now - 86400000,
        )
        if (!(await run('SELECT 1 FROM players WHERE wallet=?', wallet)).rows.length) return reply(428)
        await db.batch(
          [
            { sql: 'DELETE FROM trials WHERE id=?', args: [trial] },
            { sql: 'DELETE FROM sessions WHERE id=?', args: [hash(token || '')] },
            {
              sql: 'INSERT INTO sessions VALUES (?,?,?)',
              args: [hash(next), wallet, now + sessionSeconds * 1000],
            },
          ],
          'write',
        )
        set('trial', '', 0)
        set('farm', next, sessionSeconds)
        return reply(200, { wallet })
      }
      if (op === 'logout') {
        if (token) await run('DELETE FROM sessions WHERE id=?', hash(token))
        set('farm', '', 0)
        return reply(200)
      }
      if (op !== 'session' && op !== 'play') return reply(400)
      const player =
        token &&
        (
          await run(
            'SELECT p.* FROM players p JOIN sessions s ON p.wallet=s.wallet WHERE s.id=? AND s.expires>?',
            hash(token),
            now,
          )
        ).rows[0]
      if (!player && op === 'session') {
        if (token) set('farm', '', 0)
        const done =
          ticket &&
          (await run('SELECT 1 FROM trials WHERE id=? AND complete=1 AND started>?', trial, now - 86400000))
            .rows.length
        const guest = done ? ticket : id()
        if (!done) await run('INSERT INTO trials(id,started) VALUES (?,?)', hash(guest), now)
        set('trial', guest, 86400)
        return reply(200, { guest: true, complete: !!done, trial: guest, now: Date.now() })
      }
      if (!player) return reply(401)
      const state = JSON.parse(player.state)
      if (op === 'session')
        return reply(200, { wallet: player.wallet, rev: player.rev, state, now: Date.now() })
      if (player.wallet !== wallet || player.rev !== body.rev) return reply(409)
      advance(state, body.actions, Date.now())
      // A stale tab, replay or concurrent write can never apply a sale twice.
      const result = await run(
        'UPDATE players SET state=?, rev=rev+1 WHERE wallet=? AND rev=? AND EXISTS (SELECT 1 FROM sessions WHERE id=? AND wallet=? AND expires>?)',
        JSON.stringify(state),
        wallet,
        player.rev,
        hash(token),
        wallet,
        Date.now(),
      )
      if (result.rowsAffected !== 1) return reply(409)
      return reply(200, { rev: player.rev + 1, coins: state.profile.coins })
    } catch (error) {
      if (error instanceof InvalidAction) return reply(422)
      console.error('Farm API failure', error.code || error.name)
      return reply(503)
    }
  }
}
