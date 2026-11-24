import { siteImageUrl } from '../lib/images'
import { useSite } from '../lib/site'

/** 기본 로고 그래픽 (자체 제작) — 색상은 사이트 설정의 메인/글자 색을 따름 */
export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="18" style={{ fill: 'var(--color-sun)' }} />
      <circle cx="23" cy="28" r="7" style={{ fill: 'var(--color-ink)' }} />
      <circle cx="41" cy="28" r="7" style={{ fill: 'var(--color-ink)' }} />
      <circle cx="25.5" cy="25.5" r="2.4" fill="#fff" />
      <circle cx="43.5" cy="25.5" r="2.4" fill="#fff" />
      <path d="M22 43c5 5 15 5 20 0" style={{ stroke: 'var(--color-ink)' }} strokeWidth="4.5" fill="none" strokeLinecap="round" />
    </svg>
  )
}

/** 관리자가 올린 로고 이미지가 있으면 그것을, 없으면 기본 로고 */
export function SiteLogo({ className = 'h-9 w-9' }: { className?: string }) {
  const { settings } = useSite()
  if (settings.logoImage)
    return <img src={siteImageUrl(settings.logoImage)} alt="" className={`${className} object-contain`} />
  return <LogoMark className={className} />
}

export function Wordmark() {
  const { settings } = useSite()
  if (!settings.logoText.trim()) return null
  return (
    <span className="min-w-0 max-w-[8rem] truncate font-display text-lg leading-none tracking-tight sm:max-w-none sm:text-2xl">
      {settings.logoText}
    </span>
  )
}
