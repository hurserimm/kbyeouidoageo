/** 행사 로고 (자체 제작 그래픽) */
export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="#FFCF3F" />
      <circle cx="23" cy="28" r="7" fill="#212121" />
      <circle cx="41" cy="28" r="7" fill="#212121" />
      <circle cx="25.5" cy="25.5" r="2.4" fill="#fff" />
      <circle cx="43.5" cy="25.5" r="2.4" fill="#fff" />
      <path d="M22 43c5 5 15 5 20 0" stroke="#212121" strokeWidth="4.5" fill="none" strokeLinecap="round" />
    </svg>
  )
}

export function Wordmark() {
  return (
    <span className="font-display text-xl leading-none tracking-tight sm:text-2xl">
      보고<span className="text-sky">·</span>사고<span className="hidden sm:inline"> 전시회</span>
    </span>
  )
}
