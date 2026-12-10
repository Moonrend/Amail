import assert from 'node:assert/strict'
import { test } from 'node:test'
import nodemailer from 'nodemailer'
import { SAFE_CONTENT_ACCESS, toNodemailerAttachments } from './attachments.js'

function streamTransport() {
  return nodemailer.createTransport({ streamTransport: true, buffer: true, ...SAFE_CONTENT_ACCESS })
}

const baseMail = { from: 'sender@example.com', to: 'user@example.com', subject: 'Hi', text: 'Hi' }

test('drops file and URL sources from stored attachment descriptors', () => {
  const legacy = [
    { filename: 'a.txt', content: 'inline', path: '/etc/passwd' },
    { filename: 'b.txt', content: 'inline', href: 'http://127.0.0.1/' },
  ] as Array<Record<string, unknown>>
  const result = toNodemailerAttachments(legacy)
  for (const attachment of result) {
    assert.deepEqual(Object.keys(attachment).sort(), ['cid', 'content', 'contentType', 'filename'])
    assert.equal(attachment.content, 'inline')
  }
})

test('rejects stored attachment descriptors without inline content', () => {
  assert.throws(
    () => toNodemailerAttachments([{ filename: 'passwd', path: '/etc/passwd' } as Record<string, unknown>]),
    /attachments\[0\]\.content is required/,
  )
})

test('transport refuses to read attachment files', async () => {
  await assert.rejects(
    streamTransport().sendMail({ ...baseMail, attachments: [{ path: '/etc/passwd' }] }),
    /File access rejected/,
  )
})

test('transport refuses to fetch attachment URLs', async () => {
  await assert.rejects(
    streamTransport().sendMail({ ...baseMail, attachments: [{ path: 'http://127.0.0.1:9/' }] }),
    /Url access rejected/,
  )
  await assert.rejects(
    streamTransport().sendMail({ ...baseMail, attachments: [{ href: 'http://127.0.0.1:9/' }] }),
    /Url access rejected/,
  )
})

test('transport still sends inline attachment content', async () => {
  const info = await streamTransport().sendMail({
    ...baseMail,
    attachments: toNodemailerAttachments([{ filename: 'note.txt', content: 'inline-body', content_type: 'text/plain' }]),
  })
  const message = (info.message as Buffer).toString()
  assert.match(message, /filename=note\.txt/)
  assert.match(message, new RegExp(Buffer.from('inline-body').toString('base64')))
})
