import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AppShell } from '@/components/layout'
import { ConfirmDialog } from '@/components/confirm'
import { FormGroup, InputField } from '@/components/fields'
import { SmtpConnFields, emptySmtpConn, smtpBody, type SmtpConn } from '@/components/smtp-fields'
import { useToast } from '@/components/toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { api, authLabel, formatFromPreview, type SmtpConfig } from '@/lib/api'
import { useIcon } from '@/lib/icon-context'

export function SmtpDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const Copy = useIcon('copy')
  const ArrowLeft = useIcon('arrow-left')
  const [cfg, setCfg] = useState<SmtpConfig | null>(null)
  const [missing, setMissing] = useState(false)
  const [name, setName] = useState('')
  const [fromAddr, setFromAddr] = useState('')
  const [fromName, setFromName] = useState('')
  const [conn, setConn] = useState<SmtpConn>(emptySmtpConn())
  const [testOpen, setTestOpen] = useState(false)
  const [testMsg, setTestMsg] = useState('')
  const [sendOpen, setSendOpen] = useState(false)
  const [sendTo, setSendTo] = useState('')
  const [sendResult, setSendResult] = useState('')
  const [sending, setSending] = useState(false)
  const [delOpen, setDelOpen] = useState(false)

  function fill(c: SmtpConfig) {
    setCfg(c)
    setName(c.name || '')
    setFromAddr(c.from_address || '')
    setFromName(c.from_name || '')
    setConn({
      ...emptySmtpConn(),
      name: c.name || '',
      host: c.host || '',
      port: String(c.port || 587),
      secure: c.secure ? 'true' : 'false',
      auth_type: c.auth_type || 'password',
      username: c.username || '',
      oauth2_client_id: c.oauth2_client_id || '',
      oauth2_tenant_id: c.oauth2_tenant_id || '',
    })
  }

  useEffect(() => {
    api<SmtpConfig>(`/api/smtp-configs/${id}`)
      .then(fill)
      .catch(() => setMissing(true))
  }, [id])

  async function patch(body: Record<string, unknown>) {
    const c = await api<SmtpConfig>(`/api/smtp-configs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
    fill(c)
    toast('已保存')
  }

  const title = cfg?.name || cfg?.from_address || cfg?.username || cfg?.host || cfg?.id || '通道详情'
  const preview = formatFromPreview(fromName, fromAddr)

  return (
    <AppShell title={title}>
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <Link to="/smtp" className="inline-flex w-fit items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
          <ArrowLeft size={14} strokeWidth={1.5} />
          返回列表
        </Link>

        {missing ? (
          <Card>
            <CardHeader>
              <CardTitle>找不到这个发件通道</CardTitle>
            </CardHeader>
            <CardFooter>
              <Button asChild>
                <Link to="/smtp">回到列表</Link>
              </Button>
            </CardFooter>
          </Card>
        ) : cfg ? (
          <>
            <Card>
              <CardHeader>
                <CardTitle>{title}</CardTitle>
                <div className="flex items-center gap-1 text-[13px] text-muted-foreground">
                  通道 ID {cfg.id}
                  <Button
                    size="icon-compact"
                    variant="ghost"
                    leadingIcon={Copy}
                    aria-label="复制"
                    onClick={() => navigator.clipboard.writeText(cfg.id).then(() => toast('已复制通道 ID'))}
                  />
                </div>
                <CardDescription>
                  {cfg.host}:{cfg.port} · {authLabel(cfg.auth_type)}
                  {cfg.username ? ` · ${cfg.username}` : ''}
                </CardDescription>
                <CardDescription>发件预览：{formatFromPreview(cfg.from_name, cfg.from_address) || '未设置'}</CardDescription>
              </CardHeader>
              <CardFooter className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      const r = await api<{ success: boolean; error?: string }>(`/api/smtp-configs/${id}/test`, { method: 'POST' })
                      setTestMsg(r.success ? '连接成功，SMTP 服务器验证通过' : `连接失败：${r.error}`)
                      setTestOpen(true)
                    } catch (e) {
                      toast((e as Error).message)
                    }
                  }}
                >
                  测试连接
                </Button>
                <Button variant="secondary" onClick={() => { setSendTo(''); setSendResult(''); setSendOpen(true) }}>
                  发送测试邮件
                </Button>
                <Button variant="ghost" onClick={() => setDelOpen(true)}>删除</Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>基本信息</CardTitle>
                <CardDescription>仅用于后台识别，不影响实际发信。</CardDescription>
              </CardHeader>
              <CardContent>
                <FormGroup>
                  <InputField index={0} label="通道名称" value={name} onChange={setName} />
                </FormGroup>
              </CardContent>
              <CardFooter className="justify-end">
                <Button onClick={() => patch({ name: name || null }).catch((e) => toast(e.message))}>保存</Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>发件人覆盖</CardTitle>
                <CardDescription>
                  API 发信时的实际发件邮箱固定为此处地址。若请求里带了 from，只会保留其中的显示名。
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <FormGroup>
                  <InputField index={0} label="发件地址" value={fromAddr} onChange={setFromAddr} placeholder="noreply@example.com" />
                  <InputField index={1} label="默认显示名" value={fromName} onChange={setFromName} placeholder="通知中心" />
                </FormGroup>
                <div className="rounded-lg bg-muted px-3 py-2 font-mono text-[13px]">
                  {preview || '请填写发件地址'}
                </div>
                <p className="text-[12px] text-muted-foreground">
                  API 传入 from: "张三 &lt;other@x.com&gt;" 时 → {fromAddr ? formatFromPreview('张三', fromAddr) : '请填写发件地址'}
                </p>
              </CardContent>
              <CardFooter className="justify-end">
                <Button
                  onClick={() =>
                    patch({
                      from_address: fromAddr.trim() || null,
                      from_name: fromName.trim() || null,
                    }).catch((e) => toast(e.message))
                  }
                >
                  保存
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>连接设置</CardTitle>
                <CardDescription>SMTP 服务器、端口和登录方式。密码留空表示不修改。</CardDescription>
              </CardHeader>
              <CardContent>
                <SmtpConnFields value={conn} onChange={setConn} passwordHint="留空则保持原值" />
              </CardContent>
              <CardFooter className="justify-end">
                <Button
                  onClick={() => {
                    const body = smtpBody(conn)
                    delete body.name
                    patch(body).catch((e) => toast(e.message))
                  }}
                >
                  保存
                </Button>
              </CardFooter>
            </Card>
          </>
        ) : (
          <p className="py-16 text-center text-[13px] text-muted-foreground">加载中...</p>
        )}
      </div>

      <Dialog open={testOpen} onOpenChange={setTestOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>连接测试</DialogTitle>
          </DialogHeader>
          <p className="text-[13px]">{testMsg}</p>
          <DialogFooter>
            <Button onClick={() => setTestOpen(false)}>确定</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={sendOpen} onOpenChange={setSendOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>发送测试邮件</DialogTitle>
          </DialogHeader>
          <p className="mb-3 text-[13px] text-muted-foreground">
            {preview ? `将用 ${preview} 发出` : '尚未设置发件地址，将尝试使用登录用户名'}
          </p>
          <FormGroup>
            <InputField index={0} label="收件邮箱" type="email" value={sendTo} onChange={setSendTo} placeholder="test@example.com" />
          </FormGroup>
          {sendResult ? <p className="mt-3 text-[13px]">{sendResult}</p> : null}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSendOpen(false)}>关闭</Button>
            <Button
              loading={sending}
              onClick={async () => {
                const to = sendTo.trim()
                if (!to.includes('@')) {
                  toast('请输入有效的邮箱地址')
                  return
                }
                setSending(true)
                setSendResult('')
                try {
                  const r = await api<{ success: boolean; messageId?: string; error?: string }>(
                    `/api/smtp-configs/${id}/test-send`,
                    { method: 'POST', body: JSON.stringify({ to }) },
                  )
                  setSendResult(r.success ? `发送成功 · Message ID: ${r.messageId}` : `发送失败：${r.error}`)
                } catch (e) {
                  toast((e as Error).message)
                } finally {
                  setSending(false)
                }
              }}
            >
              发送
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={delOpen}
        onOpenChange={setDelOpen}
        title="确认删除"
        description="删除后无法用此通道发信。"
        confirmText="删除"
        onConfirm={() => {
          api(`/api/smtp-configs/${id}`, { method: 'DELETE' })
            .then(() => navigate('/smtp'))
            .catch((e) => toast(e.message))
        }}
      />
    </AppShell>
  )
}
