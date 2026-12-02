import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { fetchCategories, fetchProducts } from '../lib/api'
import { siteImageUrl } from '../lib/images'
import { useSite } from '../lib/site'
import type { HomeSectionId } from '../lib/siteSettings'
import { cx } from '../lib/format'
import { BUTTON_CLASS, SmartLink } from '../components/SmartLink'
import { useAsync } from '../lib/useAsync'
import { ProductCard } from '../components/ProductCard'
import { ArrowRight } from '../components/Icons'
import { ErrorBox, Loading } from '../components/States'
import { Lines } from '../components/Lines'
import { Showcase } from '../components/Showcase'
import { BookQuotes } from '../components/BookQuotes'
import { CheersPreview } from '../components/CheerList'
import { SiteImage } from '../components/SiteImage'

const v = (name: string) => ({ fill: `var(--color-${name})` })

function HeroArt() {
  const ink = { stroke: 'var(--color-ink)' }
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" aria-hidden="true">
      <circle cx="200" cy="200" r="150" style={v('cream')} />
      <rect x="92" y="150" width="216" height="150" rx="28" fill="#fff" style={ink} strokeWidth="6" />
      <path d="M92 190h216" style={ink} strokeWidth="6" />
      <path d="M120 150l20-46h120l20 46" style={{ ...v('sky'), ...ink }} strokeWidth="6" strokeLinejoin="round" />
      <path d="M150 104v46M200 104v46M250 104v46" style={ink} strokeWidth="6" />
      <circle cx="160" cy="240" r="22" style={{ ...v('sun'), ...ink }} strokeWidth="6" />
      <rect x="210" y="218" width="46" height="46" rx="10" style={{ ...v('berry'), ...ink }} strokeWidth="6" />
      <path d="M330 80l8 18 20 3-15 14 4 20-17-10-17 10 4-20-15-14 20-3z" style={{ ...v('sun'), ...ink }} strokeWidth="5" strokeLinejoin="round" />
      <path d="M50 300c14-14 28 14 42 0s28 14 42 0" style={{ stroke: 'var(--color-sky)' }} strokeWidth="7" fill="none" strokeLinecap="round" />
      <circle cx="70" cy="110" r="12" style={v('berry')} />
      <circle cx="345" cy="300" r="9" style={v('ink')} />
    </svg>
  )
}

/** 여러 줄 제목: 줄바꿈 그대로, 마지막 줄은 외곽선 글씨 (2줄 이상일 때) */
function HeroTitle({ text }: { text: string }) {
  const lines = text.split('\n').filter((l) => l.trim())
  return (
    <>
      {lines.map((l, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          {i === lines.length - 1 && lines.length > 1 ? (
            <span className="text-white [-webkit-text-stroke:2px_var(--color-ink)]">{l}</span>
          ) : (
            l
          )}
        </Fragment>
      ))}
    </>
  )
}

export default function Home() {
  const { settings: s } = useSite()
  const products = useAsync(fetchProducts)
  const categories = useAsync(fetchCategories)
  const catName = (id: number | null) => categories.data?.find((c) => c.id === id)?.name

  const all = products.data ?? []
  const featured = all.filter((p) => p.is_featured)
  // 추천 상품을 먼저, 4칸이 안 차면 나머지 상품으로 채움
  const shown = [...featured, ...all.filter((p) => !p.is_featured)].slice(0, 4)
  const [introFirst, ...introRest] = s.introTitle.split('\n')

  const heroButtons = s.heroButtons.filter((b) => b.label.trim())
  const visible = s.homeSections.filter((x) => x.visible)

  const sections: Record<HomeSectionId, (first: boolean) => ReactNode> = {
    // 안내 칸 (일정 · 가격 등) — 맨 위 바로 아래에 있으면 살짝 겹쳐 보이게
    info: (first) =>
      s.infoItems.length > 0 && (
        <section key="info" className={first ? 'container-page -mt-6 sm:-mt-8' : 'container-page mt-20'}>
          <div className="card grid gap-px overflow-hidden bg-line sm:grid-flow-col sm:auto-cols-fr">
            {s.infoItems.map((it, i) => (
              <div key={i} className="flex items-center gap-4 bg-white px-6 py-5">
                <SiteImage path={it.image} className="h-12 w-12 shrink-0 rounded-2xl" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink-mute">{it.label}</p>
                  <p className="mt-1 font-bold">{it.value}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ),

    pick: (first) => (
      <section key="pick" className={cx('container-page', first ? 'mt-16' : 'mt-20')}>
        <p className="text-sm font-extrabold tracking-widest text-sky">{s.pickEyebrow}</p>
        <h2 className="section-title mt-1">{s.pickTitle}</h2>
        {products.loading ? (
          <Loading />
        ) : products.error ? (
          <ErrorBox error={products.error} onRetry={products.reload} />
        ) : shown.length === 0 ? (
          <p className="py-16 text-center text-ink-soft">곧 상품이 공개돼요. 조금만 기다려 주세요!</p>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
            {shown.map((p) => (
              <ProductCard key={p.id} product={p} categoryName={catName(p.category_id)} />
            ))}
          </div>
        )}
        {s.pickButtonLabel.trim() && (
          <div className="mt-10 text-center">
            <Link to="/market" className="btn-sun">
              {s.pickButtonLabel} <ArrowRight />
            </Link>
          </div>
        )}
      </section>
    ),

    quotes: (first) => <BookQuotes key="quotes" className={first ? 'mt-16' : 'mt-24'} />,

    cheers: (first) => <CheersPreview key="cheers" className={first ? 'mt-16' : 'mt-24'} />,

    showcase: (first) => <Showcase key="showcase" className={first ? 'mt-16' : 'mt-24'} />,

    intro: (first) => (
      <section key="intro" className={cx('container-page', first ? 'mt-16' : 'mt-24')}>
        <div
          className={
            s.introImage
              ? 'grid gap-8 rounded-[2.5rem] bg-white p-8 sm:p-12 md:grid-cols-2 md:items-center lg:grid-cols-[1fr_1.2fr_1fr]'
              : 'grid gap-8 rounded-[2.5rem] bg-white p-8 sm:p-12 md:grid-cols-[1fr_1.4fr] md:items-center'
          }
        >
          <h2 className="section-title">
            {introRest.length > 0 ? (
              <>
                <Lines text={introFirst} />
                <br />
                <span className="bg-sun px-1">{introRest.join(' ')}</span>
              </>
            ) : (
              introFirst
            )}
          </h2>
          <div className="space-y-4 text-ink-soft">
            <p className="whitespace-pre-line">{s.introBody}</p>
            {s.introLinkLabel.trim() && (
              <Link to="/about" className="inline-flex items-center gap-1 font-bold text-ink hover:underline">
                {s.introLinkLabel} <ArrowRight />
              </Link>
            )}
          </div>
          <SiteImage path={s.introImage} alt="" className="h-auto w-full rounded-[2rem] md:col-span-2 lg:col-span-1" />
        </div>
      </section>
    ),
  }

  return (
    <>
      {/* HERO (항상 맨 위) */}
      <section className="bg-sun">
        <div className="container-page grid items-center gap-8 py-12 sm:py-16 md:grid-cols-2 lg:py-24">
          <div className="animate-rise">
            {s.heroBadge && <p className="inline-block rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-sun">{s.heroBadge}</p>}
            <h1 className="mt-5 font-display text-6xl leading-[0.95] sm:text-7xl lg:text-8xl">
              <HeroTitle text={s.heroTitle} />
            </h1>
            <p className="mt-6 text-lg font-bold sm:text-xl">{s.dates}</p>
            <p className="mt-3 max-w-md whitespace-pre-line text-ink/80">{s.heroDescription}</p>
            {heroButtons.length > 0 && (
              <div className="mt-8 flex flex-wrap gap-3">
                {heroButtons.map((b, i) => (
                  <SmartLink key={i} to={b.to} className={BUTTON_CLASS[b.style] ?? 'btn-primary'}>
                    {b.label} {b.style === 'primary' && <ArrowRight />}
                  </SmartLink>
                ))}
              </div>
            )}
          </div>
          {s.heroImage ? (
            // 올린 사진의 비율 그대로 (잘리지 않게)
            <div className="mx-auto w-full max-w-md animate-rise [animation-delay:120ms]">
              <img src={siteImageUrl(s.heroImage)} alt={s.eventName} className="mx-auto block h-auto max-h-[36rem] w-auto max-w-full rounded-[2.5rem]" />
            </div>
          ) : (
            <div className="mx-auto aspect-square w-full max-w-md animate-rise [animation-delay:120ms]">
              <HeroArt />
            </div>
          )}
        </div>
      </section>

      {/* 나머지 칸: 관리자 → 사이트 설정 → 메뉴 · 버튼 · 홈 화면 순서 에서 정한 순서 */}
      {visible.map((x, i) => sections[x.id](i === 0))}
    </>
  )
}
