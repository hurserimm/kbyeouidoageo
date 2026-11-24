import { useEffect, useState } from 'react'
import { siteImageUrl } from '../lib/images'
import { useSite } from '../lib/site'
import { XIcon } from './Icons'

/**
 * '우리가 만든 책 명언' — 아이들이 만든 책 명언 사진 모음.
 * 사진은 잘리지 않고 올린 비율 그대로 보이며, 누르면 크게 볼 수 있어요.
 * 관리자 → 사이트 설정 → 책 명언에서 사진을 모두 지우면 칸 전체가 숨겨집니다.
 */
export function BookQuotes({ className = '' }: { className?: string }) {
  const { settings: s } = useSite()
  const items = (s.quoteItems ?? []).filter((it) => it && it.image)
  const [open, setOpen] = useState<number | null>(null)

  useEffect(() => {
    if (open === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null)
      if (e.key === 'ArrowRight') setOpen((i) => (i === null ? i : (i + 1) % items.length))
      if (e.key === 'ArrowLeft') setOpen((i) => (i === null ? i : (i - 1 + items.length) % items.length))
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, items.length])

  if (items.length === 0) return null
  const current = open !== null ? items[open] : null

  return (
    <section className={`container-page ${className}`} aria-labelledby="quotes-title">
      <p className="text-sm font-extrabold tracking-widest text-sky">{s.quotesEyebrow}</p>
      <h2 id="quotes-title" className="section-title mt-1">
        {s.quotesTitle}
      </h2>
      {s.quotesDescription && <p className="mt-2 whitespace-pre-line text-ink-soft">{s.quotesDescription}</p>}

      {/* 사진마다 높이가 달라도 빈틈 없이 쌓이는 배치 */}
      <ul className="mt-8 columns-2 gap-4 sm:columns-3 sm:gap-6 lg:columns-4">
        {items.map((it, i) => (
          <li key={i} className="mb-4 break-inside-avoid animate-rise sm:mb-6">
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="block w-full overflow-hidden rounded-3xl border border-line bg-white text-left transition hover:-translate-y-0.5 hover:shadow-lg"
              aria-label={`${it.title || `책 명언 ${i + 1}`} 크게 보기`}
            >
              <img src={siteImageUrl(it.image!)} alt={it.title || `책 명언 ${i + 1}`} loading="lazy" decoding="async" className="block h-auto w-full" />
              {(it.title || it.body) && (
                <div className="px-4 py-3">
                  {it.title && <p className="font-bold leading-snug">{it.title}</p>}
                  {it.body && <p className="mt-0.5 whitespace-pre-line text-sm text-ink-soft">{it.body}</p>}
                </div>
              )}
            </button>
          </li>
        ))}
      </ul>

      {current && (
        <div className="fixed inset-0 z-50 flex flex-col bg-ink/90 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="책 명언 크게 보기" onClick={() => setOpen(null)}>
          <div className="flex justify-end">
            <button type="button" className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink" onClick={() => setOpen(null)} aria-label="닫기">
              <XIcon />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center gap-2 py-3" onClick={(e) => e.stopPropagation()}>
            {items.length > 1 && (
              <button type="button" className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/90 text-xl font-bold sm:flex" onClick={() => setOpen((open! - 1 + items.length) % items.length)} aria-label="이전">
                ‹
              </button>
            )}
            <img src={siteImageUrl(current.image!)} alt={current.title || '책 명언'} className="max-h-full max-w-full rounded-2xl object-contain" />
            {items.length > 1 && (
              <button type="button" className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/90 text-xl font-bold sm:flex" onClick={() => setOpen((open! + 1) % items.length)} aria-label="다음">
                ›
              </button>
            )}
          </div>
          <div className="text-center text-white" onClick={(e) => e.stopPropagation()}>
            {current.title && <p className="font-display text-2xl">{current.title}</p>}
            {current.body && <p className="mt-1 whitespace-pre-line text-white/80">{current.body}</p>}
            {items.length > 1 && (
              <div className="mt-3 flex items-center justify-center gap-4 sm:hidden">
                <button type="button" className="rounded-full bg-white/90 px-4 py-2 font-bold text-ink" onClick={() => setOpen((open! - 1 + items.length) % items.length)}>
                  ‹ 이전
                </button>
                <span className="text-sm text-white/70">
                  {open! + 1} / {items.length}
                </span>
                <button type="button" className="rounded-full bg-white/90 px-4 py-2 font-bold text-ink" onClick={() => setOpen((open! + 1) % items.length)}>
                  다음 ›
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
