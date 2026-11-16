import type { ReactNode } from 'react'
import { errorMessage } from '../lib/errors'

export function Loading({ label = '불러오는 중이에요' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-ink-mute" role="status">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-cream-deep border-t-sun-deep" />
      <span className="text-sm">{label}</span>
    </div>
  )
}

export function ErrorBox({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="card mx-auto my-10 max-w-md p-8 text-center" role="alert">
      <p className="font-display text-2xl">앗, 잠깐만요!</p>
      <p className="mt-2 text-ink-soft">{errorMessage(error)}</p>
      {onRetry && (
        <button type="button" className="btn-ghost btn-sm mt-5" onClick={onRetry}>
          다시 시도
        </button>
      )}
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-20 text-center">
      <p className="font-display text-2xl">{title}</p>
      {children && <div className="text-ink-soft">{children}</div>}
    </div>
  )
}

export function Alert({ tone = 'error', children }: { tone?: 'error' | 'info' | 'success'; children: ReactNode }) {
  const cls =
    tone === 'error'
      ? 'border-berry/40 bg-berry/10 text-[#b3262a]'
      : tone === 'success'
        ? 'border-leaf/40 bg-leaf/10 text-[#1d6b4a]'
        : 'border-sky/40 bg-sky/10 text-[#0a6d94]'
  return (
    <div className={`rounded-2xl border px-4 py-3 text-sm font-medium ${cls}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  )
}
