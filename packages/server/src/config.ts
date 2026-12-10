import 'dotenv/config'

function intEnv(name: string, fallback: number): number {
  const raw = process.env[name]
  if (!raw) return fallback
  const parsed = parseInt(raw, 10)
  return Number.isFinite(parsed) ? parsed : fallback
}

// Values that used to be shipped in docker-compose.yml / .env.example. They are public,
// so accepting them would let anyone log in to (or decrypt secrets of) a default install.
const INSECURE_ADMIN_TOKENS = new Set([
  'change-me-to-a-secure-random-string',
  'replace-with-a-strong-random-token',
])
const INSECURE_ENCRYPTION_KEYS = new Set([
  '8c7cdf448f207ed5f52ff43e0e91bf44c9181e4e1f21e77008e82a1b066c2ad4',
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
])

export const config = {
  port: intEnv('PORT', 3000),
  host: process.env.HOST || '0.0.0.0',
  adminToken: process.env.ADMIN_TOKEN || '',
  dbPath: process.env.DB_PATH || './data/amail.db',
  encryptionKey: process.env.ENCRYPTION_KEY || '',
  logLevel: process.env.LOG_LEVEL || 'info',
  smtpPool: {
    maxConnections: intEnv('SMTP_POOL_MAX_CONNECTIONS', 5),
    maxMessages: intEnv('SMTP_POOL_MAX_MESSAGES', 100),
    connectionTimeoutMs: intEnv('SMTP_CONNECTION_TIMEOUT_MS', 10_000),
    greetingTimeoutMs: intEnv('SMTP_GREETING_TIMEOUT_MS', 10_000),
    socketTimeoutMs: intEnv('SMTP_SOCKET_TIMEOUT_MS', 60_000),
  },
}

/** Fail fast instead of running with missing or publicly known credentials. */
export function assertSecureConfig(): void {
  if (!config.adminToken) {
    throw new Error('ADMIN_TOKEN is required')
  }
  if (!config.encryptionKey) {
    throw new Error('ENCRYPTION_KEY is required')
  }
  if (INSECURE_ADMIN_TOKENS.has(config.adminToken)) {
    throw new Error('ADMIN_TOKEN is set to a public default value; set a strong random token')
  }
  if (INSECURE_ENCRYPTION_KEYS.has(config.encryptionKey.toLowerCase())) {
    throw new Error('ENCRYPTION_KEY is set to a public default value; generate a new 64-char hex key')
  }
  if (config.encryptionKey && !/^[0-9a-f]{64}$/i.test(config.encryptionKey)) {
    throw new Error('ENCRYPTION_KEY must be exactly 64 hex characters (32 bytes)')
  }
}
