import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js'
import { AppShell } from '@/components/layout'
import { FieldSelect } from '@/components/fields'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { api } from '@/lib/api'

Chart.register(
  LineController, LineElement, PointElement,
  BarController, BarElement,
  DoughnutController, ArcElement,
  CategoryScale, LinearScale, Tooltip, Legend, Filler,
)

const COLORS = ['#4285f4', '#ea4335', '#fbbc04', '#34a853', '#ff6d01', '#46bdc6', '#7baaf7', '#f07b72', '#fcd04f', '#81c995']

type Overview = { total_emails: number; delivered: number; failed: number; today_sent: number }
type Daily = { date: string; total_sent: number; total_delivered: number; total_failed: number }
type Dist = { id: string; name: string | null; sent: number; delivered: number }
type KeyU = { id: string; name: string; key_prefix: string; sent: number; delivered: number; failed: number }
type Recip = { domain: string; count: number }

const chartOpts = {
  responsive: true,
  plugins: { legend: { labels: { color: '#aaa', font: { size: 12 } } } },
  scales: {
    x: { ticks: { color: '#888' }, grid: { color: 'rgba(127,127,127,.08)' } },
    y: { beginAtZero: true, ticks: { color: '#888' }, grid: { color: 'rgba(127,127,127,.08)' } },
  },
}

function rateColor(rate: number) {
  if (rate >= 95) return '#22c55e'
  if (rate >= 80) return '#3b82f6'
  return '#ef4444'
}

export function AnalyticsPage() {
  const [ov, setOv] = useState<Overview | null>(null)
  const [days, setDays] = useState('30')
  const [provider, setProvider] = useState('')
  const [keyId, setKeyId] = useState('')
  const [providers, setProviders] = useState<{ value: string; label: string }[]>([{ value: '', label: '全部 Provider' }])
  const [keys, setKeys] = useState<{ value: string; label: string }[]>([{ value: '', label: '全部 Key' }])
  const [rates, setRates] = useState<Dist[]>([])
  const [recipients, setRecipients] = useState<Recip[]>([])
  const lineRef = useRef<HTMLCanvasElement>(null)
  const pieRef = useRef<HTMLCanvasElement>(null)
  const barRef = useRef<HTMLCanvasElement>(null)
  const charts = useRef<Chart[]>([])

  useEffect(() => {
    api<Overview>('/api/analytics/overview').then(setOv).catch(() => {})
    Promise.all([
      api<Dist[]>('/api/analytics/smtp-usage'),
      api<KeyU[]>('/api/analytics/key-usage'),
      api<Dist[]>('/api/analytics/provider-distribution'),
      api<Recip[]>('/api/analytics/recipient-stats'),
    ]).then(([smtp, keyUsage, dist, recip]) => {
      setProviders([{ value: '', label: '全部 Provider' }, ...smtp.map((p) => ({ value: p.id, label: p.name || p.id }))])
      setKeys([{ value: '', label: '全部 Key' }, ...keyUsage.map((k) => ({ value: k.id, label: `${k.name} (${k.key_prefix})` }))])
      setRates(dist)
      setRecipients(recip)
      const pie = pieRef.current
      const bar = barRef.current
      if (pie) {
        const filtered = dist.filter((d) => d.sent > 0)
        charts.current.push(new Chart(pie, {
          type: 'doughnut',
          data: {
            labels: filtered.map((d) => d.name || d.id),
            datasets: [{ data: filtered.map((d) => d.sent), backgroundColor: COLORS }],
          },
          options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { color: '#aaa', font: { size: 11 } } } } },
        }))
      }
      if (bar) {
        const filtered = keyUsage.filter((d) => d.sent > 0)
        charts.current.push(new Chart(bar, {
          type: 'bar',
          data: {
            labels: filtered.map((d) => d.name),
            datasets: [
              { label: '送达', data: filtered.map((d) => d.delivered), backgroundColor: '#34a853' },
              { label: '失败', data: filtered.map((d) => d.failed), backgroundColor: '#ea4335' },
            ],
          },
          options: {
            ...chartOpts,
            scales: {
              x: { stacked: true, ticks: { color: '#888' }, grid: { display: false } },
              y: { stacked: true, beginAtZero: true, ticks: { color: '#888' }, grid: { color: 'rgba(127,127,127,.08)' } },
            },
          },
        }))
      }
    }).catch(() => {})
    return () => { charts.current.forEach((c) => c.destroy()); charts.current = [] }
  }, [])

  useEffect(() => {
    const qs = new URLSearchParams({ days })
    if (provider) qs.set('smtp_config_id', provider)
    if (keyId) qs.set('api_key_id', keyId)
    let chart: Chart | undefined
    api<Daily[]>(`/api/analytics/daily?${qs}`).then((daily) => {
      const rev = daily.slice().reverse()
      if (!lineRef.current) return
      chart = new Chart(lineRef.current, {
        type: 'line',
        data: {
          labels: rev.map((d) => d.date.slice(5)),
          datasets: [
            { label: '发送', data: rev.map((d) => d.total_sent), borderColor: '#4285f4', backgroundColor: 'rgba(66,133,244,.1)', fill: true, tension: 0.3, pointRadius: 2 },
            { label: '送达', data: rev.map((d) => d.total_delivered), borderColor: '#34a853', backgroundColor: 'rgba(52,168,83,.1)', fill: true, tension: 0.3, pointRadius: 2 },
            { label: '失败', data: rev.map((d) => d.total_failed), borderColor: '#ea4335', backgroundColor: 'rgba(234,67,53,.1)', fill: true, tension: 0.3, pointRadius: 2 },
          ],
        },
        options: chartOpts,
      })
    }).catch(() => {})
    return () => chart?.destroy()
  }, [days, provider, keyId])

  const rate = ov && ov.total_emails > 0 ? ((ov.delivered / ov.total_emails) * 100).toFixed(1) : '—'
  const maxRecip = recipients[0]?.count || 1

  return (
    <AppShell title="数据统计">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {[
          ['总发送', ov?.total_emails ?? '—'],
          ['已送达', ov?.delivered ?? '—'],
          ['失败', ov?.failed ?? '—'],
          ['今日发送', ov?.today_sent ?? '—'],
          ['成功率', ov ? `${rate}%` : '—'],
        ].map(([label, value]) => (
          <Card key={label}>
            <CardHeader>
              <CardTitle className="text-2xl">{value}</CardTitle>
              <p className="text-[12px] text-muted-foreground">{label}</p>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card className="mt-4">
        <CardHeader>
          <div className="flex flex-wrap items-end gap-3">
            {['7', '30', '90'].map((d) => (
              <ButtonLike key={d} active={days === d} onClick={() => setDays(d)}>{d} 天</ButtonLike>
            ))}
            <FieldSelect label="Provider" value={provider} onChange={setProvider} options={providers} />
            <FieldSelect label="API Key" value={keyId} onChange={setKeyId} options={keys} />
          </div>
        </CardHeader>
        <CardContent>
          <canvas ref={lineRef} height={90} />
        </CardContent>
      </Card>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Provider 发件分布</CardTitle></CardHeader>
          <CardContent><canvas ref={pieRef} height={180} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>API Key 用量</CardTitle></CardHeader>
          <CardContent><canvas ref={barRef} height={180} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Provider 成功率</CardTitle></CardHeader>
          <CardContent>
            {rates.length === 0 ? <p className="text-center text-[13px] text-muted-foreground">暂无数据</p> : rates.map((d) => {
              const pct = d.sent > 0 ? (d.delivered / d.sent) * 100 : 0
              return (
                <div key={d.id} className="mb-2.5">
                  <div className="mb-1 flex justify-between text-[13px]">
                    <span>{d.name || d.id}</span>
                    <span style={{ color: rateColor(pct) }}>{d.sent ? `${pct.toFixed(1)}%` : '—'} <span className="text-[11px] text-muted-foreground">({d.delivered}/{d.sent})</span></span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: rateColor(pct) }} />
                  </div>
                </div>
              )
            })}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>收件域名 Top 20</CardTitle></CardHeader>
          <CardContent>
            {recipients.length === 0 ? <p className="text-center text-[13px] text-muted-foreground">暂无数据</p> : recipients.map((d) => (
              <div key={d.domain} className="mb-1.5 flex items-center gap-2">
                <span className="w-28 truncate text-[13px]">{d.domain}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-foreground/70" style={{ width: `${(d.count / maxRecip) * 100}%` }} />
                </div>
                <span className="w-10 text-right text-[12px] text-muted-foreground">{d.count}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}

function ButtonLike({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`h-9 rounded-lg px-3 text-[13px] ${active ? 'bg-foreground text-background' : 'bg-accent text-foreground'}`}
    >
      {children}
    </button>
  )
}
