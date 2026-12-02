import { useEffect, useState, type FormEvent } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { checkIsAdmin } from '../../lib/adminApi'
import { IS_DEMO } from '../../lib/config'
import { errorMessage } from '../../lib/errors'
import { cx } from '../../lib/format'
import { supabase } from '../../lib/supabase'
import { LogoMark } from '../../components/Logo'
import { Alert, Loading } from '../../components/States'
import { ScrollToTop } from '../../components/Layout'

function useSession() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    if (!supabase) {
      setSession(null)
      return
    }
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  return session
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="admin-plain-font flex min-h-dvh items-center justify-center bg-cream px-4 py-10">
      <div className="w-full max-w-md">{children}</div>
    </div>
  )
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setErr(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setErr(error.message.includes('Invalid login') ? '이메일 또는 비밀번호가 맞지 않아요.' : errorMessage(error))
    setBusy(false)
  }

  return (
    <Shell>
      <form onSubmit={onSubmit} className="card p-8">
        <div className="flex items-center gap-3">
          <LogoMark className="h-10 w-10" />
          <div>
            <p className="font-display text-2xl leading-none">교사 로그인</p>
            <p className="mt-1 text-sm text-ink-mute">보고사고전시회 관리자</p>
          </div>
        </div>
        <label className="label mt-8" htmlFor="admin-email">
          이메일
        </label>
        <input id="admin-email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
        <label className="label mt-4" htmlFor="admin-pw">
          비밀번호
        </label>
        <input id="admin-pw" type="password" className="field" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        {err && (
          <div className="mt-4">
            <Alert>{err}</Alert>
          </div>
        )}
        <button className="btn-primary mt-6 w-full" disabled={busy}>
          {busy ? '로그인 중…' : '로그인'}
        </button>
      </form>
    </Shell>
  )
}

const TABS = [
  ['/admin', '주문', true],
  ['/admin/summary', '집계', false],
  ['/admin/products', '상품', false],
  ['/admin/categories', '카테고리', false],
  ['/admin/records', '놀이기록', false],
  ['/admin/cheers', '응원', false],
  ['/admin/pages', '페이지', false],
  ['/admin/settings', '사이트 설정', false],
  ['/admin/privacy', '개인정보', false],
] as const

export default function AdminLayout() {
  const session = useSession()
  const [isAdmin, setIsAdmin] = useState<boolean | undefined>(undefined)

  useEffect(() => {
    if (!session) {
      setIsAdmin(undefined)
      return
    }
    let alive = true
    checkIsAdmin()
      .then((v) => alive && setIsAdmin(v))
      .catch(() => alive && setIsAdmin(false))
    return () => {
      alive = false
    }
  }, [session])

  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])

  if (IS_DEMO)
    return (
      <Shell>
        <div className="card p-8">
          <p className="font-display text-2xl">관리자 페이지</p>
          <p className="mt-3 text-ink-soft">
            관리자 기능은 Supabase가 연결되어야 사용할 수 있어요. <code className="rounded bg-cream px-1">.env.local</code>에 Supabase 정보를 넣은 뒤 다시
            실행해 주세요. (README 참고)
          </p>
        </div>
      </Shell>
    )
  if (session === undefined) return <Loading />
  if (!session) return <Login />
  if (isAdmin === undefined) return <Loading label="권한을 확인하는 중이에요" />
  if (!isAdmin)
    return (
      <Shell>
        <div className="card p-8">
          <p className="font-display text-2xl">권한이 없어요</p>
          <p className="mt-3 text-ink-soft">
            {session.user.email} 계정은 관리자로 등록되어 있지 않아요. 관리자 등록은 Supabase SQL Editor에서만 할 수 있어요.
          </p>
          <button type="button" className="btn-ghost btn-sm mt-6" onClick={() => supabase?.auth.signOut()}>
            로그아웃
          </button>
        </div>
      </Shell>
    )

  return (
    <div className="admin-plain-font min-h-dvh bg-[#faf7ee]">
      <ScrollToTop />
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2">
            <LogoMark className="h-7 w-7" />
            <span className="font-display text-lg">관리자</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <a href="/" target="_blank" rel="noreferrer" className="hidden font-semibold text-ink-soft hover:text-ink sm:inline">
              상점 보기 ↗
            </a>
            <span className="hidden text-ink-mute md:inline">{session.user.email}</span>
            <button type="button" className="rounded-full border border-line px-3 py-1.5 font-semibold hover:bg-cream" onClick={() => supabase?.auth.signOut()}>
              로그아웃
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
          {TABS.map(([to, label, end]) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cx('shrink-0 rounded-full px-4 py-2 text-sm font-bold transition', isActive ? 'bg-ink text-white' : 'text-ink-soft hover:bg-cream')
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  )
}
