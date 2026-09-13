const TOKEN_KEY = 'amail_admin_token'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY) || ''
}

export function setToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY)
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function api<T = unknown>(path: string, opts: RequestInit = {}): Promise<T> {
  const headers = new Headers(opts.headers)
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (opts.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const res = await fetch(path, { ...opts, headers })
  if (res.status === 401 && !path.startsWith('/health')) {
    clearToken()
    if (window.location.pathname !== '/') window.location.replace('/')
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: `HTTP ${res.status}` }))
    const msg = typeof err.message === 'string' ? err.message
      : typeof err.error === 'string' ? err.error
      : `HTTP ${res.status}`
    throw new ApiError(msg, res.status)
  }
  if (res.status === 204) return undefined as T
  return res.json()
}

export const AUTH_LABELS: Record<string, string> = {
  password: '密码',
  oauth2: 'OAuth2',
  login: 'LOGIN',
  plain: 'PLAIN',
  'cram-md5': 'CRAM-MD5',
  none: '无认证',
}

export function authLabel(t?: string | null) {
  return AUTH_LABELS[t || ''] || t || '密码'
}

export function formatFromPreview(name?: string | null, address?: string | null) {
  const n = (name || '').trim()
  const a = (address || '').trim()
  if (!a) return ''
  return n ? `${n} <${a}>` : a
}

export function formatTime(ts?: string | null) {
  if (!ts) return '—'
  const d = new Date(ts)
  if (Number.isNaN(d.getTime())) return ts
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export const STATUS_LABEL: Record<string, string> = {
  delivered: '已送达',
  failed: '失败',
  queued: '队列中',
  scheduled: '定时',
  sending: '发送中',
  cancelled: '已取消',
}

export const STATUS_COLOR: Record<string, 'green' | 'red' | 'blue' | 'amber' | 'gray'> = {
  delivered: 'green',
  failed: 'red',
  queued: 'blue',
  scheduled: 'blue',
  sending: 'amber',
  cancelled: 'gray',
}

export type SmtpConfig = {
  id: string
  name: string | null
  host: string
  port: number
  secure: boolean
  auth_type: string
  username: string | null
  from_address: string | null
  from_name: string | null
  oauth2_client_id: string | null
  oauth2_tenant_id: string | null
}

export type ApiKeyRow = {
  id: string
  name: string
  key_prefix: string
  is_active: boolean
  last_used_at: string | null
  created_at: string
}
