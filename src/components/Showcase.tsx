import { Link } from 'react-router-dom'
import { siteImageUrl } from '../lib/images'
import { useSite } from '../lib/site'
import { ProductImage } from './ProductImage'

/** 구경용 물건 상세페이지 주소 */
export const showcasePath = (id: string) => `/showcase/${id}`

/**
 * '이런 물건을 팔아요!' — 판매(주문)하지 않는 구경용 물건 소개 칸.
 * 누르면 상세페이지(/showcase/:id)로 가서 사진과 설명을 볼 수 있지만, 장바구니 버튼은 없어 주문할 수 없습니다.
 * 관리자 → 사이트 설정에서 항목을 모두 지우면 칸 전체가 숨겨집니다.
 */
export function Showcase({ className = '' }: { className?: string }) {
  const { settings: s } = useSite()
  const items = (s.showcaseItems ?? []).filter((it) => it && (it.title?.trim() || it.image))
  if (items.length === 0) return null

  return (
    <section className={`container-page ${className}`} aria-labelledby="showcase-title">
      <div className="rounded-[2.5rem] border-2 border-dashed border-line bg-white/60 p-6 sm:p-10">
        <p className="text-sm font-extrabold tracking-widest text-sky">{s.showcaseEyebrow}</p>
        <h2 id="showcase-title" className="section-title mt-1">
          {s.showcaseTitle}
        </h2>
        {s.showcaseDescription && <p className="mt-2 whitespace-pre-line text-ink-soft">{s.showcaseDescription}</p>}

        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
          {items.map((it, i) => (
            <li key={it.id ?? i} className="animate-rise">
              <Link to={showcasePath(it.id ?? `s${i + 1}`)} className="group block focus-visible:rounded-3xl">
                <div className="relative aspect-square overflow-hidden rounded-3xl border border-line bg-white">
                  <ProductImage
                    path={it.image ? siteImageUrl(it.image) : undefined}
                    name={it.title || '전시 물건'}
                    className="transition duration-500 group-hover:scale-[1.04]"
                  />
                  {s.showcaseBadge && <span className="badge absolute left-3 top-3 bg-white/90 text-ink shadow-sm">{s.showcaseBadge}</span>}
                </div>
                <div className="px-1 pt-3">
                  <h3 className="font-bold leading-snug group-hover:underline group-hover:decoration-sun-deep group-hover:decoration-4 group-hover:underline-offset-4">
                    {it.title}
                  </h3>
                  {it.body && <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{it.body}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
