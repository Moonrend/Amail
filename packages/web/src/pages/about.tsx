import { useEffect, useState } from 'react'
import { AppShell } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

export function AboutPage() {
  const [version, setVersion] = useState('加载中...')

  useEffect(() => {
    fetch('/health')
      .then((r) => r.json())
      .then((d) => setVersion(`v${d.version || '未知'}`))
      .catch(() => setVersion('获取失败'))
  }, [])

  return (
    <AppShell title="关于">
      <div className="mx-auto max-w-lg">
        <div className="py-8 text-center">
          <h2 className="text-2xl font-medium">Amail</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">自托管邮件代理网关</p>
        </div>
        <p className="mb-2 text-[12px] tracking-wide text-muted-foreground">服务器</p>
        <Card>
          <CardHeader>
            <CardTitle>当前运行版本</CardTitle>
            <CardDescription>{version}</CardDescription>
          </CardHeader>
        </Card>
        <p className="mb-2 mt-5 text-[12px] tracking-wide text-muted-foreground">项目</p>
        <Card>
          <CardHeader>
            <CardTitle>开源协议</CardTitle>
            <CardDescription>MIT License</CardDescription>
          </CardHeader>
        </Card>
        <Card href="https://github.com/Moonrend/Amail" external className="mt-2">
          <CardHeader>
            <CardTitle>GitHub 仓库</CardTitle>
            <CardDescription>github.com/Moonrend/Amail</CardDescription>
          </CardHeader>
        </Card>
        <Card href="https://amail.wuyuan.dev" external className="mt-2">
          <CardHeader>
            <CardTitle>官方文档</CardTitle>
            <CardDescription>使用文档与 API 参考</CardDescription>
          </CardHeader>
        </Card>
        <p className="mb-2 mt-5 text-[12px] tracking-wide text-muted-foreground">开发者</p>
        <Card href="https://wuyuan.dev" external>
          <CardHeader>
            <CardTitle>孙悟元</CardTitle>
            <CardDescription>https://wuyuan.dev</CardDescription>
          </CardHeader>
        </Card>
        <Card href="https://x.com/wuyuandev" external className="mt-2">
          <CardHeader>
            <CardTitle>X (Twitter)</CardTitle>
            <CardDescription>@wuyuandev</CardDescription>
          </CardHeader>
        </Card>
        <Card href="https://github.com/Sunwuyuan" external className="mt-2">
          <CardHeader>
            <CardTitle>GitHub</CardTitle>
            <CardDescription>@Sunwuyuan</CardDescription>
          </CardHeader>
        </Card>
        <div className="flex justify-center gap-3 py-8">
          <Button asChild variant="secondary">
            <a href="https://afdian.com/a/wydev" target="_blank" rel="noreferrer">赞助支持</a>
          </Button>
          <Button asChild variant="ghost">
            <a href="https://github.com/Moonrend/Amail" target="_blank" rel="noreferrer">GitHub</a>
          </Button>
        </div>
      </div>
    </AppShell>
  )
}
