import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isFuture, parseScheduledAt } from './scheduled-at.js'

test('parseScheduledAt understands ISO and relative phrases', () => {
  const iso = parseScheduledAt('2026-08-05T11:52:01.858Z')
  assert.equal(iso.toISOString(), '2026-08-05T11:52:01.858Z')

  const before = Date.now()
  const rel = parseScheduledAt('in 5 minutes')
  const after = Date.now()
  assert.ok(rel.getTime() >= before + 5 * 60_000 - 50)
  assert.ok(rel.getTime() <= after + 5 * 60_000 + 50)
})

test('parseScheduledAt rejects garbage', () => {
  assert.throws(() => parseScheduledAt('next tea time'), /Invalid scheduled_at/)
})

test('isFuture is true only for later timestamps', () => {
  assert.equal(isFuture(new Date(Date.now() - 1000)), false)
  assert.equal(isFuture(new Date(Date.now() + 60_000)), true)
})
