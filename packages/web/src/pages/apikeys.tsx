import { useEffect, useState } from 'react'
import { AppShell } from '@/components/layout'
import { ConfirmDialog } from '@/components/confirm'
import { FormGroup, InputField } from '@/components/fields'
import { useToast } from '@/components/toast'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardDescription,
  CardFooter,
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
import { api, formatTime, type ApiKeyRow } from '@/lib/api'
import { useIcon } from '@/lib/icon-context'

export function ApiKeysPage() {
  const toast = useToast()
  const Plus = useIcon('plus')
  const [list, setList] = useState<ApiKeyRow[] | null>(null)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [created, setCreated] = useState('')
  const [delId, setDelId] = useState<string | null>(null)

  function load() {
    api<ApiKeyRow[]>('/api/api-keys').then(setList).catch((e) => toast(e.message))
  }
  useEffect(load, [])

  return (
    <AppShell title="API Keys">
      <div className="mx-auto max-w-5xl">
        {list === null ? (
          <p className="py-16 text-center text-[13px] text-muted-foreground">加载中...</p>
        ) : list.length === 0 ? (
          <div className="rounded-xl border border-border px-6 py-16 text-center">
            <div className="text-[15px]">暂无 API Key</div>
            <p className="mt-1 text-[13px] text-muted-foreground">点击右下角按钮创建第一个 Key</p>
          </div>
        ) : (
          <CardGroup columns={2} separated border="outlined">
            {list.map((k) => (
              <Card key={k.id}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="truncate">{k.name}</CardTitle>
                    <Badge color={k.is_active ? 'green' : 'red'} size="compact">
                      {k.is_active ? '启用' : '已禁用'}
                    </Badge>
                  </div>
                  <CardDescription className="font-mono">{k.key_prefix}</CardDescription>
                  {k.last_used_at ? (
                    <CardDescription>最后使用：{formatTime(k.last_used_at)}</CardDescription>
                  ) : null}
                </CardHeader>
                <CardFooter>
                  <Button
                    variant="ghost"
                    size="compact"
                    onClick={() =>
                      api(`/api/api-keys/${k.id}/toggle`, { method: 'PATCH', body: '{}' })
                        .then(load)
                        .catch((e) => toast(e.message))
                    }
                  >
                    {k.is_active ? '禁用' : '启用'}
                  </Button>
                  <Button variant="ghost" size="compact" onClick={() => setDelId(k.id)}>
                    删除
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </CardGroup>
        )}
      </div>

      <Button
        size="icon"
        className="fixed right-6 bottom-6 z-40"
        leadingIcon={Plus}
        aria-label="创建 Key"
        onClick={() => {
          setName('')
          setCreated('')
          setOpen(true)
        }}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>创建 API Key</DialogTitle>
            <DialogDescription>创建后请立即复制</DialogDescription>
          </DialogHeader>
          {created ? (
            <div className="space-y-2">
              <p className="text-[13px] text-destructive">请立即复制，只会显示一次：</p>
              <div className="break-all rounded-lg bg-muted px-3 py-2 font-mono text-[13px]">{created}</div>
            </div>
          ) : (
            <FormGroup>
              <InputField index={0} label="名称" value={name} onChange={setName} placeholder="My App" />
            </FormGroup>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>关闭</Button>
            {!created ? (
              <Button
                onClick={async () => {
                  try {
                    const r = await api<{ key: string }>('/api/api-keys', {
                      method: 'POST',
                      body: JSON.stringify({ name }),
                    })
                    setCreated(r.key)
                    toast('创建成功')
                    load()
                  } catch (e) {
                    toast((e as Error).message)
                  }
                }}
              >
                创建
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!delId}
        onOpenChange={(v) => { if (!v) setDelId(null) }}
        title="确认删除"
        description="删除后使用此 Key 的应用将无法发邮件。"
        confirmText="删除"
        onConfirm={() => {
          if (!delId) return
          api(`/api/api-keys/${delId}`, { method: 'DELETE' })
            .then(() => {
              toast('已删除')
              load()
            })
            .catch((e) => toast(e.message))
        }}
      />
    </AppShell>
  )
}
