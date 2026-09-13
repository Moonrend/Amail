import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AppShell } from '@/components/layout'
import { ConfirmDialog } from '@/components/confirm'
import { FormGroup, InputField } from '@/components/fields'
import { useToast } from '@/components/toast'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { api, formatTime, STATUS_COLOR, STATUS_LABEL } from '@/lib/api'
import { useIcon } from '@/lib/icon-context'

type EmailDetail = {
  id: string
  subject: string | null
  status: string
  from_address: string | null
  to_addresses: string[]
  cc: string[]
  bcc: string[]
  reply_to: string[]
  provider_name: string | null
  smtp_config_id: string | null
  key_name: string | null
  api_key_id: string | null
  scheduled_at: string | null
  created_at: string | null
  sent_at: string | null
  error_message: string | null
  html: string | null
  text: string | null
}

function join(v?: string[] | null) {
  return v?.length ? v.join(', ') : '—'
}

export function EmailDetailPage() {
  const { id = '' } = useParams()
  const toast = useToast()
  const ArrowLeft = useIcon('arrow-left')
  const [mail, setMail] = useState<EmailDetail | null>(null)
  const [missing, setMissing] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [schedOpen, setSchedOpen] = useState(false)
  const [when, setWhen] = useState('')

  function load() {
    api<EmailDetail>(`/api/emails/${id}`)
      .then(setMail)
      .catch(() => setMissing(true))
  }
  useEffect(load, [id])

  const pending = mail?.status === 'scheduled' || mail?.status === 'queued'

  return (
    <AppShell title={mail?.subject || '邮件详情'}>
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <Link to="/logs" className="inline-flex w-fit items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground">
          <ArrowLeft size={14} strokeWidth={1.5} />
          返回日志
        </Link>
        {missing ? (
          <p className="py-16 text-center text-muted-foreground">找不到这封邮件</p>
        ) : mail ? (
          <>
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <CardTitle>{mail.subject || '(无主题)'}</CardTitle>
                  <Badge color={STATUS_COLOR[mail.status] || 'gray'} size="compact">
                    {STATUS_LABEL[mail.status] || mail.status}
                  </Badge>
                </div>
                <CardDescription className="font-mono">{mail.id}</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-[80px_1fr] gap-x-3 gap-y-2 text-[13px]">
                <span className="text-muted-foreground">发件人</span><span>{mail.from_address || '—'}</span>
                <span className="text-muted-foreground">收件人</span><span>{join(mail.to_addresses)}</span>
                <span className="text-muted-foreground">抄送</span><span>{join(mail.cc)}</span>
                <span className="text-muted-foreground">密送</span><span>{join(mail.bcc)}</span>
                <span className="text-muted-foreground">回复</span><span>{join(mail.reply_to)}</span>
                <span className="text-muted-foreground">通道</span><span>{mail.provider_name || mail.smtp_config_id || '—'}</span>
                <span className="text-muted-foreground">API Key</span><span>{mail.key_name || (mail.api_key_id ? mail.api_key_id : '后台发信')}</span>
                <span className="text-muted-foreground">定时</span><span>{mail.scheduled_at || '—'}</span>
                <span className="text-muted-foreground">创建</span><span>{formatTime(mail.created_at)}</span>
                <span className="text-muted-foreground">发送</span><span>{formatTime(mail.sent_at)}</span>
                <span className="text-muted-foreground">错误</span><span>{mail.error_message || '—'}</span>
              </CardContent>
              {pending ? (
                <CardFooter className="gap-2">
                  <Button variant="secondary" onClick={() => setCancelOpen(true)}>取消发送</Button>
                  {mail.status === 'scheduled' ? (
                    <Button variant="secondary" onClick={() => { setWhen(''); setSchedOpen(true) }}>改期</Button>
                  ) : null}
                </CardFooter>
              ) : null}
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>正文</CardTitle>
              </CardHeader>
              <CardContent>
                <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-3 text-[13px]">
                  {mail.html || mail.text || '(无正文)'}
                </pre>
              </CardContent>
            </Card>
          </>
        ) : (
          <p className="py-16 text-center text-[13px] text-muted-foreground">加载中...</p>
        )}
      </div>

      <ConfirmDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="取消这封邮件？"
        description="仅对尚未发出的定时/排队邮件有效。"
        confirmText="取消发送"
        onConfirm={() => {
          api(`/api/emails/${id}/cancel`, { method: 'POST' })
            .then(() => { toast('已取消'); load() })
            .catch((e) => toast(e.message))
        }}
      />

      <Dialog open={schedOpen} onOpenChange={setSchedOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>改期</DialogTitle>
          </DialogHeader>
          <FormGroup>
            <InputField index={0} label="新的发送时间" value={when} onChange={setWhen} placeholder="ISO 或 in 10 minutes" />
          </FormGroup>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSchedOpen(false)}>取消</Button>
            <Button
              onClick={() => {
                if (!when.trim()) { toast('请填写时间'); return }
                api(`/api/emails/${id}`, { method: 'PATCH', body: JSON.stringify({ scheduled_at: when.trim() }) })
                  .then(() => {
                    setSchedOpen(false)
                    toast('已改期')
                    load()
                  })
                  .catch((e) => toast(e.message))
              }}
            >
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}
