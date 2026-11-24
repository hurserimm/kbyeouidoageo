import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { cx } from '../lib/format'
import { siteImageUrl } from '../lib/images'
import { useSite } from '../lib/site'
import { ArrowLeft } from '../components/Icons'
import { ProductImage } from '../components/ProductImage'
import { showcasePath } from '../components/Showcase'
import { Empty } from '../components/States'

/**
 * 구경용 물건 상세페이지.
 * 상품 상세와 비슷하게 보이지만 수량 · 장바구니 버튼이 없어 주문할 수 없습니다.
 */
export default function ShowcaseDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { settings: s } = useSite()
  const [active, setActive] = useState(0)

  const items = s.showcaseItems.filter((it) => it.title?.trim() || it.image)
  const idx = items.findIndex((it) => it.id === id)
  const item = idx >= 0 ? items[idx] : null

  if (!item)
    return (
      <Empty title="물건을 찾을 수 없어요">
        <Link to="/" className="btn-ghost btn-sm mt-4">
          홈으로
        </Link>
      </Empty>
    )

  const photos = [item.image, ...(item.images ?? [])].filter((p): p is string => !!p)
  const current = photos[Math.min(active, photos.length - 1)]
  const others = items.filter((it) => it.id !== item.id).slice(0, 4)

  return (
    <div className="container-page pt-6 sm:pt-10">
      <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm font-bold text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> 뒤로
      </button>

      <div className="mt-4 grid gap-8 md:grid-cols-2 md:gap-12">
        {/* 사진 (잘리지 않게) */}
        <div>
          <div className="relative aspect-square overflow-hidden rounded-3xl border border-line bg-white">
            <ProductImage path={current ? siteImageUrl(current) : undefined} name={item.title || '전시 물건'} />
            {s.showcaseBadge && <span className="badge absolute left-4 top-4 bg-white/90 text-ink shadow-sm">{s.showcaseBadge}</span>}
          </div>
          {photos.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {photos.map((p, i) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setActive(i)}
                  className={cx(
                    'h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 bg-white transition sm:h-20 sm:w-20',
                    active === i ? 'border-ink' : 'border-transparent opacity-60 hover:opacity-100',
                  )}
                  aria-label={`${i + 1}번째 사진 보기`}
                >
                  <img src={siteImageUrl(p)} alt="" className="h-full w-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 정보 */}
        <div className="md:pt-4">
          <p className="text-sm font-bold text-sky">{s.showcaseTitle}</p>
          <h1 className="mt-1 font-display text-4xl leading-tight sm:text-5xl">{item.title}</h1>
          {item.body && <p className="mt-4 whitespace-pre-line text-lg font-semibold">{item.body}</p>}
          {item.detail && <p className="mt-6 whitespace-pre-line leading-relaxed text-ink-soft">{item.detail}</p>}

          {/* 주문 대신 안내 (장바구니 버튼 없음) */}
          <div className="mt-8 rounded-2xl border-2 border-dashed border-line bg-white px-5 py-4" role="note">
            <p className="font-bold">👀 구경만 할 수 있는 물건이에요</p>
            {s.showcaseDetailNote && <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{s.showcaseDetailNote}</p>}
          </div>
          <Link to="/market" className="btn-ghost mt-4 w-full">
            주문할 수 있는 상품 보러 가기
          </Link>
        </div>
      </div>

      {others.length > 0 && (
        <section className="mt-16">
          <h2 className="text-lg font-extrabold">다른 물건도 구경해요</h2>
          <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {others.map((it) => (
              <li key={it.id}>
                <Link to={showcasePath(it.id!)} className="group block" onClick={() => setActive(0)}>
                  <div className="aspect-square overflow-hidden rounded-3xl border border-line bg-white">
                    <ProductImage path={it.image ? siteImageUrl(it.image) : undefined} name={it.title || '전시 물건'} />
                  </div>
                  <p className="mt-2 px-1 font-bold group-hover:underline">{it.title}</p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
