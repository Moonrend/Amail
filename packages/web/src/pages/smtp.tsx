import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout'
import { FormGroup, InputField } from '@/components/fields'
import { SmtpConnFields, emptySmtpConn, smtpBody, type SmtpConn } from '@/components/smtp-fields'
import { useToast } from '@/components/toast'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardDescription,
  CardGroup,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { api, authLabel, formatFromPreview, type SmtpConfig } from '@/lib/api'
import { useIcon } from '@/lib/icon-context'

type Autoconfig = {
  domain?: string
  source?: string
  smtp: { host: string; port: number; secure?: boolean; socketType?: string; authType?: string; username?: string }[]
}

export function SmtpPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const Plus = useIcon('plus')
  const [list, setList] = useState<SmtpConfig[] | null>(null)
  const [emailOpen, setEmailOpen] = useState(false)
  const [manualOpen, setManualOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [discovering, setDiscovering] = useState(false)
  const [status, setStatus] = useState('')
  const [results, setResults] = useState<Autoconfig | null>(null)
  const [conn, setConn] = useState<SmtpConn>(emptySmtpConn())
  const [pendingFrom, setPendingFrom] = useState('')

  function load() {
    api<SmtpConfig[]>('/api/smtp-configs')
      .then(setList)
      .catch((e) => toast(e.message))
  }

  useEffect(load, [])

  function openAdd() {
    setEmail('')
    setStatus('')
    setResults(null)
    setEmailOpen(true)
  }

  async function discover() {
    const addr = email.trim()
    if (!addr.includes('@')) {
      toast('请输入有效的邮箱地址')
      return
    }
    const domain = addr.split('@')[1]
    setDiscovering(true)
    setStatus(`正在查询 ${domain} 的 SMTP 配置...`)
    try {
      const result = await api<Autoconfig>(`/api/autoconfig?domain=${encodeURIComponent(domain)}`)
      setResults(result)
      if (!result.smtp?.length) {
        setStatus('未找到自动配置，请手动填写 SMTP 设置')
        window.setTimeout(() => showManual(addr), 800)
      } else {
        const source = result.source === 'thunderbird' ? 'Thunderbird Autoconfig' : 'DNS SRV'
        setStatus(`从 ${source} 找到 ${result.smtp.length} 个 SMTP 配置`)
      }
    } catch (e) {
      setStatus(`查询失败：${(e as Error).message}`)
    } finally {
      setDiscovering(false)
    }
  }

  function showManual(addr: string, preset?: Partial<SmtpConn> & { from?: string }) {
    setEmailOpen(false)
    const next = emptySmtpConn()
    next.name = preset?.name || (addr.includes('@') ? addr.split('@')[1] : '')
    next.host = preset?.host || ''
    next.port = preset?.port || '587'
    next.secure = preset?.secure || 'false'
    next.auth_type = preset?.auth_type || 'password'
    next.username = preset?.username || addr
    setConn(next)
    setPendingFrom(addr)
    setManualOpen(true)
  }

  function pickConfig(s: Autoconfig['smtp'][number]) {
    const addr = email.trim()
    showManual(addr, {
      name: results?.domain || '',
      host: s.host,
      port: String(s.port),
      secure: s.secure ? 'true' : 'false',
      auth_type: s.authType || 'password',
      username: (s.username || '%EMAILADDRESS%').replace('%EMAILADDRESS%', addr),
    })
  }

  async function create() {
    try {
      const created = await api<{ id: string }>('/api/smtp-configs', {
        method: 'POST',
        body: JSON.stringify(smtpBody(conn, { from_address: pendingFrom || null })),
      })
      toast('已创建，请确认发件人覆盖')
      setManualOpen(false)
      navigate(`/smtp/${created.id}`)
    } catch (e) {
      toast((e as Error).message)
    }
  }

  return (
    <AppShell title="发件通道">
      <div className="mx-auto max-w-5xl">
        {list === null ? (
          <p className="py-16 text-center text-[13px] text-muted-foreground">加载中...</p>
        ) : list.length === 0 ? (
          <div className="rounded-xl border border-border px-6 py-16 text-center">
            <div className="text-[15px]">暂无发件通道</div>
            <p className="mt-1 text-[13px] text-muted-foreground">点击右下角按钮添加第一个通道</p>
          </div>
        ) : (
          <CardGroup columns={2} separated border="outlined">
            {list.map((c) => {
              const title = c.name || c.from_address || c.username || c.host || c.id
              const from = formatFromPreview(c.from_name, c.from_address)
              return (
                <Card key={c.id} label={title} onClick={() => navigate(`/smtp/${c.id}`)}>
                  <CardHeader>
                    <CardTitle className="truncate">{title}</CardTitle>
                    <CardDescription>
                      {c.host}:{c.port} · {authLabel(c.auth_type)}
                    </CardDescription>
                    <CardDescription>
                      {from ? `发件：${from}` : '未设置发件地址'}
                    </CardDescription>
                  </CardHeader>
                </Card>
              )
            })}
          </CardGroup>
        )}
      </div>

      <Button
        size="icon"
        className="fixed right-6 bottom-6 z-40"
        leadingIcon={Plus}
        aria-label="添加通道"
        onClick={openAdd}
      />

      <Dialog open={emailOpen} onOpenChange={setEmailOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>添加发件通道</DialogTitle>
            <DialogDescription>输入邮箱地址，自动发现 SMTP 服务器配置</DialogDescription>
          </DialogHeader>
          <FormGroup>
            <InputField index={0} label="邮箱地址" type="email" value={email} onChange={setEmail} placeholder="user@example.com" />
          </FormGroup>
          {status ? <p className="mt-3 text-[13px] text-muted-foreground">{status}</p> : null}
          {results?.smtp?.length ? (
            <div className="mt-3 flex flex-col gap-2">
              {results.smtp.map((s, i) => (
                <button
                  key={`${s.host}:${s.port}:${i}`}
                  type="button"
                  className="rounded-lg border border-border px-3 py-2 text-left text-[13px] hover:bg-hover"
                  onClick={() => pickConfig(s)}
                >
                  <div className="font-medium">
                    {s.host}:{s.port}{' '}
                    <span className="font-normal text-muted-foreground">
                      {s.secure ? 'SSL/TLS' : s.socketType || 'STARTTLS'}
                    </span>
                  </div>
                  <div className="text-[12px] text-muted-foreground">
                    认证：{s.authType || 'password'} · 用户名：{s.username || '%EMAILADDRESS%'}
                  </div>
                </button>
              ))}
            </div>
          ) : null}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEmailOpen(false)}>取消</Button>
            <Button variant="secondary" onClick={() => showManual(email.trim())}>手动填写</Button>
            <Button loading={discovering} onClick={discover}>发现配置</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>连接设置</DialogTitle>
          </DialogHeader>
          <SmtpConnFields value={conn} onChange={setConn} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setManualOpen(false)}>取消</Button>
            <Button onClick={create}>创建</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}