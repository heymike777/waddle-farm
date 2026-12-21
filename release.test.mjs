import { test } from 'node:test'
import assert from 'node:assert/strict'
import collect from './api/events.js'

function request(body, headers = {}, method = 'POST') {
  let result
  const res = {
    setHeader() {},
    status(code) {
      result = code
      return this
    },
    end() {},
  }
  collect(
    {
      body,
      method,
      headers: {
        host: 'game.example',
        origin: 'https://game.example',
        'content-type': 'application/json',
        ...headers,
      },
    },
    res,
  )
  return result
}
test('Only bounded event counters are logged', (t) => {
  const log = t.mock.method(console, 'log', () => {})
  const rows = [
    ['sale', 9, 14],
    ['script_error', 1, 1],
  ]
  assert.equal(request(rows), 204)
  for (const input of [
    null,
    [],
    {},
    [null],
    ['sale'],
    [['sale', 0, 1, 'extra']],
    [['wallet', 0, 1]],
    [['sale', 10, 1]],
    [['hire', -1, 2]],
    [['hire', 3, 0]],
    [['sale', 1, 1.3]],
    [['sale', 1, 1000]],
    Array(21).fill(rows[0]),
  ]) {
    assert.equal(request(input), 400)
  }
  assert.equal(request(rows, { origin: 'https://another.example' }), 403)
  assert.equal(request(rows, { 'content-length': '4096' }), 413)
  assert.equal(request(rows, { 'content-type': 'text/plain' }), 415)
  assert.equal(request(rows, {}, 'GET'), 405)
  assert.equal(log.mock.calls.length, 1)
  assert.deepEqual(JSON.parse(log.mock.calls[0].arguments[0]), { source: 'pocket-harvest', events: rows })
})
