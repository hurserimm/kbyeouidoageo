import { Link } from 'react-router-dom'
import { fetchCheers, type Cheer } from '../lib/cheers'
import { useSite } from '../lib/site'
import { useAsync } from '../lib/useAsync'
import { ArrowRight } from './Icons'

const TINTS = ['bg-sun/40', 'bg-sky/15', 'bg-berry/15', 'bg-white']

/** 응원 카드 묶음 (말풍선 모양) */
export function CheerCards({ cheers }: { cheers: Cheer[] }) {
  return (
    <ul className="columns-1 gap-4 sm:columns-2 lg:columns-3">
      {cheers.map((c, i) => (
        <li key={c.id} className={`mb-4 break-inside-avoid rounded-3xl rounded-bl-md border border-line p-5 ${TINTS[i % TINTS.length]}`}>
          <p className="whitespace-pre-line text-lg leading-relaxed">{c.message}</p>
          <p className="mt-3 text-sm font-bold text-ink-soft">— {c.nickname}</p>
        </li>
      ))}
    </ul>
  )
}

/** 홈 화면 칸: 최근 공개된 응원 몇 개 (없으면 칸을 숨김) */
export function CheersPreview({ className = '' }: { className?: string }) {
  const { settings: s } = useSite()
  const { data } = useAsync(() => fetchCheers(6).catch(() => [] as Cheer[]))
  if (!data || data.length === 0) return null
  return (
    <section className={`container-page ${className}`} aria-labelledby="cheers-preview-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-extrabold tracking-widest text-sky">{s.cheersEyebrow}</p>
          <h2 id="cheers-preview-title" className="section-title mt-1">
            {s.cheersTitle}
          </h2>
          {s.cheersDescription && <p className="mt-2 whitespace-pre-line text-ink-soft">{s.cheersDescription}</p>}
        </div>
        <Link to="/cheers" className="inline-flex items-center gap-1 font-bold hover:underline">
          응원 모두 보기 <ArrowRight />
        </Link>
      </div>
      <div className="mt-8">
        <CheerCards cheers={data} />
      </div>
    </section>
  )
}
