import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSendEmailBody } from './email-schema.js'

test('normalizes provider_id into provider for SDK-compatible requests', () => {
  const parsed = parseSendEmailBody({
    provider_id: 'smtp_123',
    from: 'Sender <sender@example.com>',
    to: ['user@example.com'],
    subject: 'Hello',
    html: '<p>Hello</p>',
  })

  assert.equal(parsed.success, true)
  if (parsed.success) {
    assert.equal(parsed.data.provider, 'smtp_123')
  }
})

test('defaults missing provider_id to auto and allows omitting from', () => {
  const parsed = parseSendEmailBody({
    to: 'user@example.com',
    subject: 'Hello',
    text: 'Hello',
  })

  assert.equal(parsed.success, true)
  if (parsed.success) {
    assert.equal(parsed.data.provider, 'auto')
    assert.equal(parsed.data.from, undefined)
  }
})

test('keeps provider alias for backward-compatible requests', () => {
  const parsed = parseSendEmailBody({
    provider: 'auto',
    from: 'sender@example.com',
    to: 'user@example.com',
    subject: 'Hello',
    text: 'Hello',
  })

  assert.equal(parsed.success, true)
  if (parsed.success) {
    assert.equal(parsed.data.provider, 'auto')
  }
})

test('rejects send payload without html or text', () => {
  const parsed = parseSendEmailBody({
    to: 'user@example.com',
    subject: 'Hello',
  })
  assert.equal(parsed.success, false)
})

for (const source of [
  { path: '/etc/passwd' },
  { path: 'https://169.254.169.254/latest/meta-data/' },
  { href: 'http://127.0.0.1:8080/admin' },
  { raw: 'Content-Type: text/plain\r\n\r\nhello' },
]) {
  test(`rejects attachment with file or URL source: ${Object.keys(source)[0]}`, () => {
    const parsed = parseSendEmailBody({
      to: 'user@example.com',
      subject: 'Hello',
      text: 'Hello',
      attachments: [{ filename: 'leak.txt', content: 'x', ...source }],
    })
    assert.equal(parsed.success, false)
  })
}

test('rejects attachment without inline content', () => {
  const parsed = parseSendEmailBody({
    to: 'user@example.com',
    subject: 'Hello',
    text: 'Hello',
    attachments: [{ filename: 'empty.txt' }],
  })
  assert.equal(parsed.success, false)
})

test('accepts attachment with inline content', () => {
  const parsed = parseSendEmailBody({
    to: 'user@example.com',
    subject: 'Hello',
    text: 'Hello',
    attachments: [{ filename: 'note.txt', content: 'hello', content_type: 'text/plain' }],
  })
  assert.equal(parsed.success, true)
})
