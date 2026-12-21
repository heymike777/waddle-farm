import { validEvent } from '../src/events.js'
export default function collect(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') return res.status(405).end()
  if (req.headers.origin !== 'https://' + req.headers.host) return res.status(403).end()
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return res.status(415).end()
  if (Number(req.headers['content-length']) > 2048) return res.status(413).end()
  const rows = req.body
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 20 ||
    !rows.every((row) => Array.isArray(row) && row.length === 3 && validEvent(row))
  )
    return res.status(400).end()
  console.log(JSON.stringify({ source: 'pocket-harvest', events: rows }))
  return res.status(204).end()
}
