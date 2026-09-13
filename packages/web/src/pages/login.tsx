import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { FormGroup, InputField } from '@/components/fields'
import { useToast } from '@/components/toast'
import { setToken } from '@/lib/api'

export function LoginPage() {
  const [token, setTok] = useState('')
  const [loading, setLoading] = useState(false)
  const toast = useToast()
  const navigate = useNavigate()

  async function login() {
    const value = token.trim()
    if (!value) {
      toast('请输入 Admin Token')
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/analytics/overview', {
        headers: { Authorization: `Bearer ${value}` },
      })
      if (!res.ok) throw new Error()
      setToken(value)
      navigate('/smtp', { replace: true })
    } catch {
      toast('Token 无效')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <div className="flex w-full max-w-sm flex-col gap-5">
        <div className="text-center">
          <h1 className="text-2xl font-medium">Amail</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">自托管邮件代理网关</p>
        </div>
        <FormGroup>
          <InputField
            index={0}
            label="Admin Token"
            type="password"
            autoComplete="current-password"
            value={token}
            onChange={setTok}
            onKeyDown={(e) => {
              if (e.key === 'Enter') login()
            }}
          />
        </FormGroup>
        <Button className="w-full" loading={loading} onClick={login}>
          登录
        </Button>
      </div>
    </div>
  )
}
