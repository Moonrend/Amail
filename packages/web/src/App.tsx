import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { ToastProvider } from '@/components/toast'
import { getToken } from '@/lib/api'
import { AboutPage } from '@/pages/about'
import { AnalyticsPage } from '@/pages/analytics'
import { ApiKeysPage } from '@/pages/apikeys'
import { EmailDetailPage } from '@/pages/email-detail'
import { LoginPage } from '@/pages/login'
import { LogsPage } from '@/pages/logs'
import { SendPage } from '@/pages/send'
import { SmtpDetailPage } from '@/pages/smtp-detail'
import { SmtpPage } from '@/pages/smtp'

function RequireAuth() {
  if (!getToken()) return <Navigate to="/" replace />
  return <Outlet />
}

function GuestOnly() {
  if (getToken()) return <Navigate to="/smtp" replace />
  return <Outlet />
}

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <Routes>
          <Route element={<GuestOnly />}>
            <Route path="/" element={<LoginPage />} />
          </Route>
          <Route element={<RequireAuth />}>
            <Route path="/smtp" element={<SmtpPage />} />
            <Route path="/smtp/:id" element={<SmtpDetailPage />} />
            <Route path="/send" element={<SendPage />} />
            <Route path="/apikeys" element={<ApiKeysPage />} />
            <Route path="/logs" element={<LogsPage />} />
            <Route path="/logs/:id" element={<EmailDetailPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/about" element={<AboutPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  )
}

export default App
