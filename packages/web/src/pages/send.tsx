import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AppShell } from '@/components/layout'
import { FieldSelect, FormGroup, InputField, TextAreaField } from '@/components/fields'
import { useToast } from '@/components/toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from '@/components/ui/card'
import { TabItem, TabPanel, Tabs, TabsList } from '@/components/ui/tabs'
import { api, type SmtpConfig } from '@/lib/api'

function splitAddrs(s: string) {
  return s.split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean)
}

export function SendPage() {
  const toast = useToast()
  const [providers, setProviders] = useState<{ value: string; label: string }[]>([
    { value: 'auto', label: '自动' },
  ])
  const [tab, setTab] = useState('single')

  const [sProvider, setSProvider] = useState('auto')
  const [sFrom, setSFrom] = useState('')
  const [sTo, setSTo] = useState('')
  const [sCc, setSCc] = useState('')
  const [sBcc, setSBcc] = useState('')
  const [sReply, setSReply] = useState('')
  const [sSubject, setSSubject] = useState('')
  const [sFormat, setSFormat] = useState('text')
  const [sBody, setSBody] = useState('')
  const [sWhen, setSWhen] = useState('')
  const [sResult, setSResult] = useState<{ ok: boolean; id: string; status: string } | null>(null)
  const [sLoading, setSLoading] = useState(false)

  const [bProvider, setBProvider] = useState('auto')
  const [bFrom, setBFrom] = useState('')
  const [bTo, setBTo] = useState('')
  const [bSubject, setBSubject] = useState('')
  const [bFormat, setBFormat] = useState('text')
  const [bBody, setBBody] = useState('')
  const [bWhen, setBWhen] = useState('')
  const [bResult, setBResult] = useState<{ ok: number; errors: { index: number; message: string }[] } | null>(null)
  const [bLoading, setBLoading] = useState(false)

  useEffect(() => {
    api<SmtpConfig[]>('/api/smtp-configs')
      .then((list) => {
        setProviders([
          { value: 'auto', label: '自动' },
          ...list.map((c) => ({
            value: c.id,
            label: `${c.name || c.from_address || c.host}${c.from_address ? ` · ${c.from_address}` : ''}`,
          })),
        ])
      })
      .catch((e) => toast(e.message))
  }, [toast])

  async function sendSingle() {
    const to = splitAddrs(sTo)
    if (!to.length || !sSubject.trim() || !sBody) {
      toast('请填写收件人、主题和正文')
      return
    }
    const payload: Record<string, unknown> = {
      to: to.length === 1 ? to[0] : to,
      subject: sSubject.trim(),
      provider_id: sProvider || 'auto',
    }
    if (sFrom.trim()) payload.from = sFrom.trim()
    if (sFormat === 'html') payload.html = sBody
    else payload.text = sBody
    const cc = splitAddrs(sCc)
    const bcc = splitAddrs(sBcc)
    if (cc.length) payload.cc = cc
    if (bcc.length) payload.bcc = bcc
    if (sReply.trim()) payload.reply_to = sReply.trim()
    if (sWhen.trim()) payload.scheduled_at = sWhen.trim()

    setSLoading(true)
    try {
      const r = await api<{ id: string; status: string }>('/api/send', {
        method: 'POST',
        body: JSON.stringify(payload),
      })
      setSResult({ ok: r.status !== 'failed', id: r.id, status: r.status })
      if (r.status !== 'failed') toast(r.status === 'scheduled' ? '已加入定时队列' : '已发送')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setSLoading(false)
    }
  }

  async function sendBatch() {
    const lines = bTo.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
    if (!lines.length || !bSubject.trim() || !bBody) {
      toast('请填写收件人、主题和正文')
      return
    }
    if (lines.length > 100) {
      toast('一次最多 100 封')
      return
    }
    const emails = lines.map((to) => {
      const item: Record<string, unknown> = {
        to,
        subject: bSubject.trim(),
        provider_id: bProvider || 'auto',
      }
      if (bFrom.trim()) item.from = bFrom.trim()
      if (bFormat === 'html') item.html = bBody
      else item.text = bBody
      if (bWhen.trim()) item.scheduled_at = bWhen.trim()
      return item
    })
    setBLoading(true)
    try {
      const r = await api<{ data: unknown[]; errors?: { index: number; message: string }[] }>('/api/send/batch', {
        method: 'POST',
        body: JSON.stringify(emails),
      })
      const errors = r.errors || []
      setBResult({ ok: (r.data || []).length, errors })
      toast(`批量完成：${(r.data || []).length} 成功${errors.length ? `，${errors.length} 失败` : ''}`)
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBLoading(false)
    }
  }

  const formatOpts = [
    { value: 'text', label: '纯文本' },
    { value: 'html', label: 'HTML' },
  ]

  return (
    <AppShell title="发信">
      <div className="mx-auto max-w-2xl">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabItem value="single" label="单封" />
            <TabItem value="batch" label="批量" />
          </TabsList>
          <TabPanel value="single" className="mt-4">
            <Card>
              <CardHeader>
                <CardDescription>
                  发件邮箱由通道的「发件人覆盖」决定。这里只需填收件人和内容；from 只当作显示名。
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <FieldSelect label="发件通道" value={sProvider} onChange={setSProvider} options={providers} />
                <FormGroup>
                  <InputField index={0} label="显示名（可选）" value={sFrom} onChange={setSFrom} placeholder="通知中心。邮箱由通道覆盖" />
                  <InputField index={1} label="收件人" value={sTo} onChange={setSTo} placeholder="多个用逗号分隔" />
                  <InputField index={2} label="抄送（可选）" value={sCc} onChange={setSCc} />
                  <InputField index={3} label="密送（可选）" value={sBcc} onChange={setSBcc} />
                  <InputField index={4} label="回复地址（可选）" value={sReply} onChange={setSReply} />
                  <InputField index={5} label="主题" value={sSubject} onChange={setSSubject} />
                </FormGroup>
                <FieldSelect label="正文格式" value={sFormat} onChange={setSFormat} options={formatOpts} />
                <TextAreaField label="正文" value={sBody} onChange={setSBody} rows={8} />
                <FormGroup>
                  <InputField index={0} label="定时发送（可选）" value={sWhen} onChange={setSWhen} placeholder="ISO 时间或 in 5 minutes" />
                </FormGroup>
                {sResult ? (
                  <p className="text-[13px]">
                    {sResult.ok ? '已受理' : '发送失败'} · 状态 {sResult.status} ·{' '}
                    <Link className="underline" to={`/logs/${sResult.id}`}>{sResult.id}</Link>
                  </p>
                ) : null}
              </CardContent>
              <CardFooter className="justify-end">
                <Button loading={sLoading} onClick={sendSingle}>发送</Button>
              </CardFooter>
            </Card>
          </TabPanel>
          <TabPanel value="batch" className="mt-4">
            <Card>
              <CardHeader>
                <CardDescription>每行一个收件人，共用同一主题和正文。一次最多 100 封。</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                <FieldSelect label="发件通道" value={bProvider} onChange={setBProvider} options={providers} />
                <FormGroup>
                  <InputField index={0} label="显示名（可选）" value={bFrom} onChange={setBFrom} />
                </FormGroup>
                <TextAreaField label="收件人（每行一个）" value={bTo} onChange={setBTo} rows={8} />
                <FormGroup>
                  <InputField index={0} label="主题" value={bSubject} onChange={setBSubject} />
                </FormGroup>
                <FieldSelect label="正文格式" value={bFormat} onChange={setBFormat} options={formatOpts} />
                <TextAreaField label="正文" value={bBody} onChange={setBBody} rows={6} />
                <FormGroup>
                  <InputField index={0} label="定时发送（可选）" value={bWhen} onChange={setBWhen} placeholder="ISO 时间或 in 5 minutes" />
                </FormGroup>
                {bResult ? (
                  <div className="text-[13px]">
                    成功 {bResult.ok} 封
                    {bResult.errors.length
                      ? `，失败 ${bResult.errors.length} 封：${bResult.errors.map((e) => `#${e.index + 1} ${e.message}`).join('；')}`
                      : ''}
                    {bResult.ok ? (
                      <div className="mt-2">
                        <Link className="underline" to="/logs">查看日志</Link>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </CardContent>
              <CardFooter className="justify-end">
                <Button loading={bLoading} onClick={sendBatch}>批量发送</Button>
              </CardFooter>
            </Card>
          </TabPanel>
        </Tabs>
      </div>
    </AppShell>
  )
}
