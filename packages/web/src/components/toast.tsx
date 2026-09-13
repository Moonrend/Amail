import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'

const ToastContext = createContext<(msg: string) => void>(() => {})

export function useToast() {
  return useContext(ToastContext)
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null)
  const toast = useCallback((next: string) => {
    setMsg(next)
    window.setTimeout(() => setMsg(null), 2400)
  }, [])
  return (
    <ToastContext.Provider value={toast}>
      {children}
      {msg ? (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-[80] -translate-x-1/2 rounded-lg bg-foreground px-4 py-2.5 text-[13px] text-background shadow-surface-4"
        >
          {msg}
        </div>
      ) : null}
    </ToastContext.Provider>
  )
}
