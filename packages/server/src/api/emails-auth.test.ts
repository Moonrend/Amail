import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Configure before the dynamically imported modules read config at import time.
const tempDir = mkdtempSync(join(tmpdir(), 'amail-auth-test-'))
process.env.DB_PATH = join(tempDir, 'test.db')
process.env.ADMIN_TOKEN = 'test-admin-token'
process.env.ENCRYPTION_KEY = 'a'.repeat(64)

const { default: Fastify } = await import('fastify')
const { emailRoutes } = await import('./emails.js')
const { getDb } = await import('../db/index.js')
const { apiKeys, emailLogs, smtpConfigs } = await import('../db/schema.js')
const { generateApiKey, hashKey } = await import('../crypto.js')

after(() => rmSync(tempDir, { recursive: true, force: true }))

test('email objects are scoped to the owning API key', async (t) => {
  const db = getDb()
  const keyA = generateApiKey()
  const keyB = generateApiKey()

  db.insert(apiKeys).values([
    { id: 'key-a', name: 'A', keyHash: hashKey(keyA), keyPrefix: 'am_a...' },
    { id: 'key-b', name: 'B', keyHash: hashKey(keyB), keyPrefix: 'am_b...' },
  ]).run()

  db.insert(smtpConfigs).values({
    id: 'smtp-a', name: 'Primary', host: 'smtp.internal.example', port: 587,
  }).run()

  const future = new Date(Date.now() + 60_000).toISOString()
  db.insert(emailLogs).values({
    id: 'mail-a',
    apiKeyId: 'key-a',
    smtpConfigId: 'smtp-a',
    fromAddress: 'sender@example.com',
    toAddresses: JSON.stringify(['victim@example.com']),
    subject: 'secret',
    status: 'scheduled',
    scheduledAt: future,
    queuedAt: new Date().toISOString(),
    payload: JSON.stringify({ text: 'confidential body' }),
  }).run()

  const app = Fastify()
  await app.register(emailRoutes)
  t.after(async () => { await app.close() })

  const auth = (key: string) => ({ authorization: `Bearer ${key}` })

  const own = await app.inject({ method: 'GET', url: '/emails/mail-a', headers: auth(keyA) })
  assert.equal(own.statusCode, 200)
  assert.equal(own.json().text, 'confidential body')

  const otherRead = await app.inject({ method: 'GET', url: '/emails/mail-a', headers: auth(keyB) })
  assert.equal(otherRead.statusCode, 404)

  const otherPatch = await app.inject({
    method: 'PATCH', url: '/emails/mail-a', headers: auth(keyB),
    payload: { scheduled_at: 'in 5 minutes' },
  })
  assert.equal(otherPatch.statusCode, 404)

  const otherCancel = await app.inject({ method: 'POST', url: '/emails/mail-a/cancel', headers: auth(keyB) })
  assert.equal(otherCancel.statusCode, 404)

  const otherDelete = await app.inject({ method: 'DELETE', url: '/emails/mail-a', headers: auth(keyB) })
  assert.equal(otherDelete.statusCode, 404)

  // Still scheduled and untouched after all rejected attempts.
  const row = db.select().from(emailLogs).all().find((r) => r.id === 'mail-a')
  assert.equal(row?.status, 'scheduled')
  assert.equal(row?.scheduledAt, future)
})

test('providers endpoint hides SMTP infrastructure details', async (t) => {
  const db = getDb()
  const key = generateApiKey()
  db.insert(apiKeys).values({ id: 'key-c', name: 'C', keyHash: hashKey(key), keyPrefix: 'am_c...' }).run()

  const app = Fastify()
  await app.register(emailRoutes)
  t.after(async () => { await app.close() })

  const res = await app.inject({ method: 'GET', url: '/emails/providers', headers: { authorization: `Bearer ${key}` } })
  assert.equal(res.statusCode, 200)
  const providers = res.json().data
  const primary = providers.find((p: { id: string }) => p.id === 'smtp-a')
  assert.ok(primary)
  assert.equal(primary.from_address, null)
  for (const provider of providers) assert.equal('host' in provider, false)
  assert.equal(res.headers['cache-control'], 'no-store')
})
