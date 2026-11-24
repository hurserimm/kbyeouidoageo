import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchPlayRecords } from '../lib/api'
import { dateOnly } from '../lib/format'
import { useSignedUrls } from '../lib/images'
import type { PlayRecord } from '../lib/types'
import { useAsync } from '../lib/useAsync'
import { useSite } from '../lib/site'
import { ArrowLeft, XIcon } from '../components/Icons'
import { Empty, ErrorBox, Loading } from '../components/States'
import { SiteImage } from '../components/SiteImage'

/** natural: 사진 원래 비율 그대로 (대표 사진). 아니면 칸 안에 잘리지 않게 전체를 맞춤 */
function Photo({ url, alt, className, onOpen, natural = false }: { url?: string; alt: string; className?: string; onOpen?: () => void; natural?: boolean }) {
  if (!url) return <div className={`aspect-[4/3] bg-cream-deep ${className ?? ''}`} aria-label={`${alt} (사진 없음)`} role="img" />
  return (
    <button type="button" onClick={onOpen} className={`block overflow-hidden bg-white ${natural ? '' : 'aspect-square'} ${className ?? ''}`} aria-label={`${alt} 크게 보기`}>
      <img
        src={url}
        alt={alt}
        loading="lazy"
        className={`${natural ? 'h-auto w-full' : 'h-full w-full object-contain'} transition duration-500 hover:scale-[1.03]`}
      />
    </button>
  )
}

function Block({ label, text, quote }: { label: string; text: string; quote?: boolean }) {
  if (!text.trim()) return null
  return (
    <div>
      <h4 className="text-xs font-extrabold tracking-widest text-sky">{label}</h4>
      {quote ? (
        <div className="mt-3 space-y-2">
          {text
            .split('\n')
            .filter((l) => l.trim())
            .map((l, i) => (
              <p key={i} className="relative w-fit max-w-full rounded-3xl rounded-tl-md bg-sun px-5 py-3 font-display text-lg leading-snug">
                {l}
              </p>
            ))}
        </div>
      ) : (
        <p className="mt-2 whitespace-pre-line leading-relaxed text-ink-soft">{text}</p>
      )}
    </div>
  )
}

function Exhibit({ record, urls, index, onOpen }: { record: PlayRecord; urls: Record<string, string>; index: number; onOpen: (u: string) => void }) {
  const cover = record.cover_image ? urls[record.cover_image] : undefined
  return (
    <article id={`r-${record.id}`} className="scroll-mt-24 animate-rise">
      <div className="grid gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-12">
        <div className={index % 2 === 1 ? 'lg:order-2' : ''}>
          <Photo url={cover} alt={record.title} natural className="w-full rounded-[2rem]" onOpen={() => cover && onOpen(cover)} />
        </div>
        <div className="flex flex-col gap-6">
          <div>
            <p className="font-display text-5xl text-sun-deep">{String(index + 1).padStart(2, '0')}</p>
            <h3 className="mt-1 font-display text-3xl leading-tight sm:text-4xl">{record.title}</h3>
            <p className="mt-2 text-sm font-semibold text-ink-mute">{dateOnly(record.record_date)}</p>
          </div>
          <Block label="유아의 말" text={record.child_quotes} quote />
          <Block label="놀이 과정" text={record.play_process} />
        </div>
      </div>
      {record.images.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {record.images.map((p, i) => (
            <Photo key={p} url={urls[p]} alt={`${record.title} 사진 ${i + 1}`} className="w-full rounded-2xl" onOpen={() => urls[p] && onOpen(urls[p])} />
          ))}
        </div>
      )}
      <div className="mt-6 grid gap-6 rounded-[2rem] bg-white p-6 sm:grid-cols-2 sm:p-8">
        <Block label="교사의 지원" text={record.teacher_support} />
        <Block label="교사의 평가" text={record.teacher_evaluation} />
      </div>
    </article>
  )
}

export default function PlayRecords() {
  const { settings } = useSite()
  const { data, loading, error, reload } = useAsync(fetchPlayRecords)
  const [lightbox, setLightbox] = useState<string | null>(null)

  const paths = useMemo(
    () => (data ?? []).flatMap((r) => [r.cover_image, ...r.images].filter((p): p is string => !!p)),
    [data],
  )
  const urls = useSignedUrls(paths)

  // 검색엔진 노출 방지 (숨겨진 페이지)
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    const prev = document.title
    document.title = settings.recordsTitle
    return () => {
      meta.remove()
      document.title = prev
    }
  }, [settings.recordsTitle])

  useEffect(() => {
    if (!lightbox) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setLightbox(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [lightbox])

  return (
    <div className="pb-10">
      <section className="bg-ink text-white">
        <div className="container-page grid gap-10 py-14 sm:py-20 md:grid-cols-[1fr_auto] md:items-center">
          <div className="min-w-0">
          <Link to="/" className="inline-flex items-center gap-1 text-sm font-bold text-white/60 hover:text-white">
            <ArrowLeft className="h-4 w-4" /> 상점으로
          </Link>
          <p className="mt-8 text-sm font-extrabold tracking-[0.3em] text-sun">SECRET GALLERY</p>
          <h1 className="mt-2 font-display text-5xl leading-tight sm:text-7xl">{settings.recordsTitle}</h1>
          <p className="mt-4 max-w-xl whitespace-pre-line text-white/70">{settings.recordsDescription}</p>
          {data && data.length > 1 && (
            <nav className="mt-8 flex flex-wrap gap-2" aria-label="기록 목차">
              {data.map((r, i) => (
                <a key={r.id} href={`#r-${r.id}`} className="rounded-full border border-white/25 px-4 py-2 text-sm font-semibold hover:bg-white hover:text-ink">
                  {String(i + 1).padStart(2, '0')} {r.title}
                </a>
              ))}
            </nav>
          )}
          </div>
          <SiteImage path={settings.recordsImage} className="h-auto w-full rounded-[2rem] md:w-72 lg:w-80" />
        </div>
      </section>

      <div className="container-page mt-14">
        {loading ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} onRetry={reload} />
        ) : !data || data.length === 0 ? (
          <Empty title="아직 공개된 기록이 없어요" />
        ) : (
          <div className="space-y-24">
            {data.map((r, i) => (
              <Exhibit key={r.id} record={r} urls={urls} index={i} onOpen={setLightbox} />
            ))}
          </div>
        )}
      </div>

      {lightbox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="" className="max-h-full max-w-full rounded-xl object-contain" />
          <button type="button" className="absolute right-4 top-4 flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink" aria-label="닫기">
            <XIcon />
          </button>
        </div>
      )}
    </div>
  )
}
