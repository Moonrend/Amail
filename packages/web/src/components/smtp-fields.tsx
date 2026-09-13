import { FieldSelect, FormGroup, InputField } from '@/components/fields'
import { Button } from '@/components/ui/button'

export type SmtpConn = {
  name: string
  host: string
  port: string
  secure: string
  auth_type: string
  username: string
  password: string
  oauth2_client_id: string
  oauth2_client_secret: string
  oauth2_refresh_token: string
  oauth2_tenant_id: string
}

export const emptySmtpConn = (): SmtpConn => ({
  name: '',
  host: '',
  port: '587',
  secure: 'false',
  auth_type: 'password',
  username: '',
  password: '',
  oauth2_client_id: '',
  oauth2_client_secret: '',
  oauth2_refresh_token: '',
  oauth2_tenant_id: '',
})

export function suggestSecure(port: string) {
  const n = parseInt(port, 10)
  if (n === 465) return 'true'
  if (n === 587 || n === 2525) return 'false'
  if (n === 25) return 'none'
  return null
}

export function oauthHint(host: string) {
  const h = host.toLowerCase()
  if (h.includes('outlook') || h.includes('office365') || h.includes('microsoft')) {
    return 'Microsoft：需要 SMTP.Send 权限、Client Secret 和 Refresh Token。'
  }
  if (h.includes('gmail') || h.includes('google')) {
    return 'Google：启用 Gmail API，用授权码换取 Refresh Token。'
  }
  return '请向邮件服务商申请 OAuth2 Client ID / Secret / Refresh Token。'
}

const SECURE_OPTS = [
  { value: 'false', label: 'STARTTLS' },
  { value: 'true', label: 'SSL/TLS' },
  { value: 'none', label: '无加密' },
]

const AUTH_OPTS = [
  { value: 'password', label: '密码' },
  { value: 'login', label: 'LOGIN' },
  { value: 'plain', label: 'PLAIN' },
  { value: 'cram-md5', label: 'CRAM-MD5' },
  { value: 'oauth2', label: 'OAuth2' },
  { value: 'none', label: '无认证' },
]

const PORTS = [
  { port: '587', label: 'STARTTLS' },
  { port: '465', label: 'SSL/TLS' },
  { port: '25', label: '无加密' },
  { port: '2525', label: 'STARTTLS' },
]

export function SmtpConnFields({
  value,
  onChange,
  passwordHint,
}: {
  value: SmtpConn
  onChange: (next: SmtpConn) => void
  passwordHint?: string
}) {
  const isOAuth = value.auth_type === 'oauth2'
  const isNone = value.auth_type === 'none'
  const set = (patch: Partial<SmtpConn>) => onChange({ ...value, ...patch })

  return (
    <div className="flex flex-col gap-3">
      <FormGroup>
        <InputField index={0} label="通道名称" value={value.name} onChange={(name) => set({ name })} placeholder="例如公司通知邮箱" />
        <InputField index={1} label="SMTP 服务器" value={value.host} onChange={(host) => set({ host })} placeholder="smtp.gmail.com" />
        <InputField
          index={2}
          label="端口"
          type="number"
          value={value.port}
          onChange={(port) => {
            const secure = suggestSecure(port)
            set(secure ? { port, secure } : { port })
          }}
        />
      </FormGroup>
      <div className="flex flex-wrap gap-1.5 pl-1">
        {PORTS.map((p) => (
          <Button
            key={p.port}
            type="button"
            size="compact"
            variant={value.port === p.port ? 'secondary' : 'ghost'}
            onClick={() => set({ port: p.port, secure: suggestSecure(p.port) || value.secure })}
          >
            {p.port} {p.label}
          </Button>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FieldSelect label="加密方式" value={value.secure} onChange={(secure) => set({ secure })} options={SECURE_OPTS} />
        <FieldSelect label="认证方式" value={value.auth_type} onChange={(auth_type) => set({ auth_type })} options={AUTH_OPTS} />
      </div>
      {!isOAuth && !isNone ? (
        <FormGroup>
          <InputField index={0} label="用户名" value={value.username} onChange={(username) => set({ username })} />
          <InputField
            index={1}
            label="密码"
            type="password"
            value={value.password}
            onChange={(password) => set({ password })}
            placeholder={passwordHint}
          />
        </FormGroup>
      ) : null}
      {isOAuth ? (
        <>
          <p className="text-[13px] text-muted-foreground">{oauthHint(value.host)}</p>
          <FormGroup>
            <InputField index={0} label="Client ID" value={value.oauth2_client_id} onChange={(oauth2_client_id) => set({ oauth2_client_id })} />
            <InputField index={1} label="Client Secret" type="password" value={value.oauth2_client_secret} onChange={(oauth2_client_secret) => set({ oauth2_client_secret })} placeholder={passwordHint} />
            <InputField index={2} label="Refresh Token" type="password" value={value.oauth2_refresh_token} onChange={(oauth2_refresh_token) => set({ oauth2_refresh_token })} placeholder={passwordHint} />
            <InputField index={3} label="Tenant ID（Microsoft 专用）" value={value.oauth2_tenant_id} onChange={(oauth2_tenant_id) => set({ oauth2_tenant_id })} placeholder="common" />
          </FormGroup>
        </>
      ) : null}
    </div>
  )
}

export function smtpBody(conn: SmtpConn, extra: Record<string, unknown> = {}) {
  const body: Record<string, unknown> = {
    name: conn.name || null,
    host: conn.host,
    port: parseInt(conn.port, 10) || 587,
    secure: conn.secure === 'true',
    auth_type: conn.auth_type,
    username: conn.username || undefined,
    ...extra,
  }
  if (conn.password) body.password = conn.password
  if (conn.oauth2_client_id) body.oauth2_client_id = conn.oauth2_client_id
  if (conn.oauth2_client_secret) body.oauth2_client_secret = conn.oauth2_client_secret
  if (conn.oauth2_refresh_token) body.oauth2_refresh_token = conn.oauth2_refresh_token
  if (conn.oauth2_tenant_id) body.oauth2_tenant_id = conn.oauth2_tenant_id
  return body
}
