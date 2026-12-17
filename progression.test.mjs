import { test } from 'node:test'
import assert from 'node:assert/strict'
import { adventure, challenge, formatTime, practicePoints } from './src/progression.js'
import { orderSize, soldCarrots } from './src/market.js'

test('Adventure totals come from completed orders across every queue rotation', () => {
  let total = 0
  for (let sales = 0; sales < 200; sales++) {
    assert.equal(soldCarrots(sales), total)
    assert.equal(adventure(sales, false).complete, total >= 50)
    total += orderSize(sales)
  }
  assert.equal(adventure(1, false).xp, 14)
  assert.equal(adventure(3, true).stars, 1)
  assert.equal(adventure(3, false).stars, 0)
  assert.equal(adventure(20, true).stars, 3)
  assert.equal(adventure(20, true).xp, soldCarrots(20) + 200 + 750)
})
test('practice changes the bonus at Monday midnight UTC and never counts partial orders', () => {
  const start = Date.UTC(2026, 11, 14)
  const before = challenge(start - 1)
  const current = challenge(start)
  assert.equal(before.ends, start)
  assert.equal(before.week + 1, current.week)
  assert.notEqual(before.bonusEvery, current.bonusEvery)
  assert.deepEqual(challenge(start + 7 * 86400000 - 1), current)
  assert.equal(practicePoints(0, 3), 0)
  assert.equal(practicePoints(1, 3), 14)
  assert.equal(practicePoints(3, 3), 64)
  assert.equal(practicePoints(3, 4), 39)
  assert.equal(formatTime(179.99), '3:00')
  assert.equal(formatTime(0.01), '0:01')
  assert.equal(formatTime(-0.01), '0:00')
})
test('Potato Hills counts only even-indexed potato orders for bonus XP and its second star', () => {
  let potatoes = 0
  for (let i = 0; i < 100; i++) {
    const stage = adventure(i, true, false, 1)
    assert.equal(stage.complete, i >= 20)
    assert.equal(stage.goals[1].value, potatoes)
    assert.equal(stage.stars, Number(i >= 20) + Number(potatoes >= 50) + Number(i >= 9))
    assert.equal(stage.xp, soldCarrots(i) + potatoes + 10 * i + 250 * stage.stars)
    if (i % 2 === 0) potatoes += orderSize(i)
  }
  assert.equal(adventure(14, true).xp + adventure(2, false, false, 1).xp, 721)
})
