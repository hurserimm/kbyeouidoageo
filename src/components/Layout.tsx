import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useCart } from '../lib/cart'
import { IS_DEMO, PLAY_RECORDS_PATH } from '../lib/config'
import { useSite } from '../lib/site'
import { cx } from '../lib/format'
import { BagIcon } from './Icons'
import { SiteLogo, Wordmark } from './Logo'
import { SiteImage } from './SiteImage'
import { SmartLink, SmartNavLink } from './SmartLink'

export function DemoBanner() {
  if (!IS_DEMO) return null
  return (
    <div className="bg-ink px-4 py-2 text-center text-xs font-semibold text-sun sm:text-sm" role="status">
      데모 모드 · 서버(Supabase)가 연결되지 않아 주문이 실제로 저장되지 않습니다
    </div>
  )
}

function Header() {
  const { count } = useCart()
  const { settings } = useSite()
  const location = useLocation()
  const navigate = useNavigate()
  const clicks = useRef<number[]>([])

  // 홈 화면에서 작은 로고를 연속 3번 누르면 숨겨진 놀이기록으로 이동
  const onLogoClick = (e: React.MouseEvent) => {
    if (location.pathname !== '/') return
    const now = Date.now()
    clicks.current = [...clicks.current.filter((t) => now - t < 900), now]
    if (clicks.current.length >= 3) {
      e.preventDefault()
      clicks.current = []
      navigate(PLAY_RECORDS_PATH)
    }
  }

  const nav = (isActive: boolean) =>
    cx(
      'shrink-0 whitespace-nowrap rounded-full px-2.5 py-2 text-sm font-extrabold tracking-wide transition sm:px-4',
      isActive ? 'bg-ink text-white' : 'hover:bg-cream-deep',
    )
  const items = settings.navItems.filter((it) => it.label.trim())

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-cream/90 backdrop-blur">
      <div className="container-page flex h-16 items-center justify-between gap-2 sm:h-20">
        <Link to="/" onClick={onLogoClick} className="flex min-w-0 shrink items-center gap-2 select-none" aria-label="홈으로">
          <SiteLogo className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
          <Wordmark />
        </Link>
        <nav className="flex min-w-0 items-center gap-1" aria-label="주요 메뉴">
          {/* 메뉴가 많으면 옆으로 밀어서 볼 수 있음 (관리자 → 사이트 설정 → 메뉴 · 버튼) */}
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
            {items.map((it, i) => (
              <SmartNavLink key={i} to={it.to} className={nav}>
                {it.label}
              </SmartNavLink>
            ))}
          </div>
          <NavLink
            to="/cart"
            className={({ isActive }) =>
              cx('relative ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition', isActive ? 'bg-ink text-white' : 'hover:bg-cream-deep')
            }
            aria-label={`장바구니 (${count}개)`}
          >
            <BagIcon />
            {count > 0 && (
              <span key={count} className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 animate-pop items-center justify-center rounded-full bg-berry px-1 text-[11px] font-bold text-white">
                {count > 99 ? '99+' : count}
              </span>
            )}
          </NavLink>
        </nav>
      </div>
    </header>
  )
}

function Footer() {
  const { settings } = useSite()
  return (
    <footer className="mt-24 border-t border-line bg-cream-deep/60">
      <div className="container-page grid gap-8 py-12 text-sm text-ink-soft sm:grid-cols-3">
        <div>
          <SiteImage path={settings.footerImage} className="mb-4 h-20 w-20 rounded-2xl" />
          <p className="font-display text-2xl text-ink">{settings.eventName}</p>
          <p className="mt-2">{settings.footerTagline}</p>
          <p>{settings.dates}</p>
        </div>
        <div className="flex flex-col gap-2">
          {settings.footerLinks
            .filter((it) => it.label.trim())
            .map((it, i) => (
              <SmartLink key={i} to={it.to} className="w-fit hover:text-ink">
                {it.label}
              </SmartLink>
            ))}
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <p>{settings.footerNote}</p>
          <Link to="/admin" className="text-xs text-ink-mute hover:text-ink">교사용</Link>
        </div>
      </div>
    </footer>
  )
}

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])
  return null
}

export function Layout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollToTop />
      <DemoBanner />
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

export { ScrollToTop }
