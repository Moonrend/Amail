import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AppShell } from '@/components/layout'
import { ConfirmDialog } from '@/components/confirm'
import { FieldSelect } from '@/components/fields'
import { useToast } from '@/components/toast'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { api, formatTime, STATUS_COLOR, STATUS_LABEL } from '@/lib/api'

type EmailRow = {
  id: string
  subject: string | null
  from_address: string
  to_addresses: string[] | string
  provider_name: string | null
  key_name: string | null
  key_prefix: string | null
  has_html: boolean
  has_text: boolean
  has_attachments: boolean
  attachment_count: number
  status: string
  error_message: string | null
  sent_at: string | null
  created_at: string
}

type KeyOpt = { id: string; name: string; key_prefix: string }

const STATUS_OPTS = [
  { value: '', label: '全部状态' },
  { value: 'delivered', label: '已送达' },
  { value: 'failed', label: '失败' },
  { value: 'queued', label: '队列中' },
  { value: 'scheduled', label: '定时' },
  { value: 'sending', label: '发送中' },
  { value: 'cancelled', label: '已取消' },
]

export function LogsPage() {
  const toast = useToast()
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [keyId, setKeyId] = useState('')
  const [keys, setKeys] = useState<KeyOpt[]>([])
  const [rows, setRows] = useState<EmailRow[] | null>(null)
  const [pg, setPg] = useState({ page: 1, pages: 1, total: 0 })
  const [clearOpen, setClearOpen] = useState(false)

  useEffect(() => {
    api<KeyOpt[]>('/api/analytics/key-usage').then(setKeys).catch(() => {})
  }, [])

  useEffect(() => {
    const qs = new URLSearchParams({ page: String(page), limit: '30' })
    if (status) qs.set('status', status)
    if (keyId) qs.set('api_key_id', keyId)
    api<{ data: EmailRow[]; pagination: { page: number; pages: number; total: number } }>(`/api/emails?${qs}`)
      .then((r) => {
        setRows(r.data)
        setPg(r.pagination)
      })
      .catch((e) => toast(e.message))
  }, [page, status, keyId, toast])

  const keyOpts = [{ value: '', label: '全部 Key' }, ...keys.map((k) => ({ value: k.id, label: `${k.name} (${k.key_prefix})` }))]

  return (
    <AppShell title="邮件日志">
      <div className="flex flex-wrap items-end gap-3">
        <FieldSelect
          label="状态"
          value={status}
          onChange={(v) => { setStatus(v); setPage(1) }}
          options={STATUS_OPTS}
        />
        <FieldSelect
          label="API Key"
          value={keyId}
          onChange={(v) => { setKeyId(v); setPage(1) }}
          options={keyOpts}
        />
        <div className="flex-1" />
        <Button variant="secondary" asChild>
          <Link to="/send">发信</Link>
        </Button>
        <Button variant="secondary" onClick={() => setClearOpen(true)}>清除日志</Button>
      </div>

      <div className="mt-4 overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>主题</TableHead>
              <TableHead>发件人</TableHead>
              <TableHead>收件人</TableHead>
              <TableHead>Provider</TableHead>
              <TableHead>API Key</TableHead>
              <TableHead>附件</TableHead>
              <TableHead>状态</TableHead>
              <TableHead>错误信息</TableHead>
              <TableHead>时间</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows === null ? (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">加载中...</TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">暂无邮件记录</TableCell>
              </TableRow>
            ) : (
              rows.map((e, i) => {
                const to = Array.isArray(e.to_addresses) ? e.to_addresses.join(', ') : e.to_addresses || ''
                return (
                  <TableRow
                    key={e.id}
                    index={i}
                    className="cursor-pointer"
                    onClick={() => navigate(`/logs/${e.id}`)}
                  >
                    <TableCell>
                      <div className="max-w-[240px] truncate">{e.subject || '(无主题)'}</div>
                      <div className="mt-0.5 flex gap-1 text-[11px] text-muted-foreground">
                        {e.has_html ? 'HTML' : null} {e.has_text ? 'Text' : null}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[160px] truncate">{e.from_address}</TableCell>
                    <TableCell className="max-w-[160px] truncate">{to}</TableCell>
                    <TableCell className="max-w-[140px] truncate">{e.provider_name || '—'}</TableCell>
                    <TableCell>
                      <div className="max-w-[140px] truncate">{e.key_name || '—'}</div>
                      {e.key_prefix ? <div className="text-[11px] text-muted-foreground">{e.key_prefix}</div> : null}
                    </TableCell>
                    <TableCell>{e.has_attachments ? `${e.attachment_count} 个` : '—'}</TableCell>
                    <TableCell>
                      <Badge color={STATUS_COLOR[e.status] || 'gray'} size="compact">
                        {STATUS_LABEL[e.status] || e.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="max-w-[180px] truncate text-destructive">{e.error_message || '—'}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {formatTime(e.sent_at || e.created_at)}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {pg.pages > 1 || pg.total > 0 ? (
        <div className="mt-4 flex items-center justify-center gap-3 text-[13px] text-muted-foreground">
          {pg.page > 1 ? <Button variant="ghost" onClick={() => setPage(pg.page - 1)}>上一页</Button> : null}
          <span>第 {pg.page} / {pg.pages || 1} 页 · 共 {pg.total} 条</span>
          {pg.page < pg.pages ? <Button variant="ghost" onClick={() => setPage(pg.page + 1)}>下一页</Button> : null}
        </div>
      ) : null}

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title="清除日志"
        description="确定要清除所有邮件日志吗？此操作不可撤销。"
        confirmText="确认清除"
        onConfirm={() => {
          api('/api/analytics/logs', { method: 'DELETE' })
            .then(() => {
              toast('日志已清除')
              setPage(1)
              setRows([])
              setPg({ page: 1, pages: 1, total: 0 })
            })
            .catch((e) => toast(e.message))
        }}
      />
    </AppShell>
  )
}
