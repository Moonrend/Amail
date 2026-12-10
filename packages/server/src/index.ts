import Fastify from 'fastify'
import cors from '@fastify/cors'
import { fileURLToPath } from 'node:url'
import { dirname, extname, join, resolve } from 'node:path'
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs'
import { config, assertSecureConfig } from './config.js'
import { getDb } from './db/index.js'
import { emailRoutes } from './api/emails.js'
import { smtpConfigRoutes } from './api/smtp-configs.js'
import { apiKeyRoutes } from './api/api-keys.js'
import { analyticsRoutes } from './api/analytics.js'
import { adminEmailRoutes } from './api/admin-emails.js'
import { registerErrorHandler } from './errors.js'
import { startScheduler } from './services/scheduler.js'

const __dirname = dirname(fileURLToPath(import.meta.url))

// 管理后台 SPA：packages/web/dist

let appVersion = '0.0.0'
for (const p of [
  join(__dirname, '..', '..', 'amail', 'package.json'),
  join(__dirname, '..', '..', '..', 'packages', 'amail', 'package.json'),
]) {
  try {
    const pkg = JSON.parse(readFileSync(p, 'utf-8'))
    if (pkg.version) { appVersion = pkg.version; break }
  } catch { /* try next */ }
}

function mime(file: string) {
  switch (extname(file)) {
    case '.html': return 'text/html; charset=utf-8'
    case '.js': return 'text/javascript; charset=utf-8'
    case '.css': return 'text/css; charset=utf-8'
    case '.svg': return 'image/svg+xml'
    case '.ico': return 'image/x-icon'
    case '.woff': return 'font/woff'
    case '.woff2': return 'font/woff2'
    case '.json': return 'application/json'
    case '.png': return 'image/png'
    case '.webp': return 'image/webp'
    case '.map': return 'application/json'
    default: return 'application/octet-stream'
  }
}

async function main() {
  assertSecureConfig()

  const app = Fastify({
    logger: { level: config.logLevel },
    bodyLimit: 5 * 1024 * 1024,
  })
  registerErrorHandler(app)

  // Basic hardening headers. The SPA sets its own CSP separately so inline styles keep working.
  app.addHook('onSend', async (_request, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff')
    reply.header('X-Frame-Options', 'DENY')
    reply.header('Referrer-Policy', 'no-referrer')
    return payload
  })

  await app.register(cors, { origin: true })

  getDb()
  app.log.info('Database initialized')

  await app.register(emailRoutes)
  await app.register(smtpConfigRoutes)
  await app.register(apiKeyRoutes)
  await app.register(analyticsRoutes)
  await app.register(adminEmailRoutes)

  app.get('/health', async () => ({ status: 'ok', version: appVersion }))

  const webDist = join(__dirname, '..', '..', 'web', 'dist')
  if (existsSync(join(webDist, 'index.html'))) {
    app.setNotFoundHandler((req, reply) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return reply.code(404).send({ error: 'Not found' })
      }
      const url = req.url.split('?')[0]
      if (url.startsWith('/api') || url.startsWith('/emails') || url === '/health') {
        return reply.code(404).send({ error: 'Not found' })
      }
      const rel = url.replace(/^\/+/, '')
      const requested = resolve(webDist, rel)
      const root = resolve(webDist)
      let file = requested === root || requested.startsWith(root + '\\') || requested.startsWith(root + '/')
        ? requested
        : join(webDist, 'index.html')
      if (!existsSync(file) || statSync(file).isDirectory()) file = join(webDist, 'index.html')
      return reply.type(mime(file)).send(createReadStream(file))
    })
  } else {
    app.log.warn(`Admin SPA missing at ${webDist} — build packages/web, or use Vite on :5173`)
  }

  await app.listen({ port: config.port, host: config.host })
  startScheduler(app.log)
  app.log.info(`Amail running at http://${config.host}:${config.port}`)
  app.log.info(`Admin panel: http://localhost:${config.port}`)
  app.log.info(`API endpoint: http://localhost:${config.port}/emails`)
}

main().catch((err) => {
  console.error('Failed to start Amail:', err)
  process.exit(1)
})
