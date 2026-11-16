import { Link } from 'react-router-dom'
import { fetchCategories, fetchProducts } from '../lib/api'
import { EVENT } from '../lib/config'
import { useAsync } from '../lib/useAsync'
import { ProductCard } from '../components/ProductCard'
import { ArrowRight } from '../components/Icons'
import { ErrorBox, Loading } from '../components/States'

function HeroArt() {
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" aria-hidden="true">
      <circle cx="200" cy="200" r="150" fill="#FFF9E7" />
      <rect x="92" y="150" width="216" height="150" rx="28" fill="#fff" stroke="#212121" strokeWidth="6" />
      <path d="M92 190h216" stroke="#212121" strokeWidth="6" />
      <path d="M120 150l20-46h120l20 46" fill="#05B2F5" stroke="#212121" strokeWidth="6" strokeLinejoin="round" />
      <path d="M150 104v46M200 104v46M250 104v46" stroke="#212121" strokeWidth="6" />
      <circle cx="160" cy="240" r="22" fill="#FFCF3F" stroke="#212121" strokeWidth="6" />
      <rect x="210" y="218" width="46" height="46" rx="10" fill="#FE5356" stroke="#212121" strokeWidth="6" />
      <path d="M330 80l8 18 20 3-15 14 4 20-17-10-17 10 4-20-15-14 20-3z" fill="#FFCF3F" stroke="#212121" strokeWidth="5" strokeLinejoin="round" />
      <path d="M50 300c14-14 28 14 42 0s28 14 42 0" stroke="#05B2F5" strokeWidth="7" fill="none" strokeLinecap="round" />
      <circle cx="70" cy="110" r="12" fill="#FE5356" />
      <circle cx="345" cy="300" r="9" fill="#212121" />
    </svg>
  )
}

export default function Home() {
  const products = useAsync(fetchProducts)
  const categories = useAsync(fetchCategories)
  const catName = (id: number | null) => categories.data?.find((c) => c.id === id)?.name

  const all = products.data ?? []
  const featured = all.filter((p) => p.is_featured)
  // 추천 상품을 먼저, 4칸이 안 차면 나머지 상품으로 채움
  const shown = [...featured, ...all.filter((p) => !p.is_featured)].slice(0, 4)

  return (
    <>
      {/* HERO */}
      <section className="bg-sun">
        <div className="container-page grid items-center gap-8 py-12 sm:py-16 md:grid-cols-2 lg:py-24">
          <div className="animate-rise">
            <p className="inline-block rounded-full bg-ink px-4 py-1.5 text-sm font-bold text-sun">{EVENT.hosts}</p>
            <h1 className="mt-5 font-display text-6xl leading-[0.95] sm:text-7xl lg:text-8xl">
              보고
              <br />
              사고
              <br />
              <span className="text-white [-webkit-text-stroke:2px_#212121]">전시회</span>
            </h1>
            <p className="mt-6 text-lg font-bold sm:text-xl">{EVENT.dates}</p>
            <p className="mt-3 max-w-md text-ink/80">
              아이들이 직접 고르고 만들고 준비한 물건들을 소개해요. 마음에 드는 물건을 미리 주문하면 행사 날 아이 손에 전해 드려요.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/market" className="btn-primary">
                상품 보러 가기 <ArrowRight />
              </Link>
              <Link to="/about" className="btn-ghost">
                전시회 이야기
              </Link>
            </div>
          </div>
          <div className="mx-auto aspect-square w-full max-w-md animate-rise [animation-delay:120ms]">
            <HeroArt />
          </div>
        </div>
      </section>

      {/* 일정 */}
      <section className="container-page -mt-6 sm:-mt-8">
        <div className="card grid gap-px overflow-hidden bg-line sm:grid-cols-3">
          {[
            ['언제', EVENT.dates],
            ['가격', '모든 상품 0원 · 결제 없음'],
            ['받는 방법', '행사 기간에 아이 반에서 전달'],
          ].map(([k, v]) => (
            <div key={k} className="bg-white px-6 py-5">
              <p className="text-xs font-bold text-ink-mute">{k}</p>
              <p className="mt-1 font-bold">{v}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 추천 상품 */}
      <section className="container-page mt-20">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-extrabold tracking-widest text-sky">PICK</p>
            <h2 className="section-title mt-1">아이들이 추천해요</h2>
          </div>
          <Link to="/market" className="hidden items-center gap-1 font-bold hover:underline sm:inline-flex">
            전체 상품 <ArrowRight />
          </Link>
        </div>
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
        <div className="mt-10 text-center">
          <Link to="/market" className="btn-sun">
            전체 상품 보기 <ArrowRight />
          </Link>
        </div>
      </section>

      {/* 소개 */}
      <section className="container-page mt-24">
        <div className="grid gap-8 rounded-[2.5rem] bg-white p-8 sm:p-12 md:grid-cols-[1fr_1.4fr] md:items-center">
          <h2 className="section-title">
            보고, 고르고,
            <br />
            <span className="bg-sun px-1">사는</span> 즐거움
          </h2>
          <div className="space-y-4 text-ink-soft">
            <p>
              ‘보고사고전시회’는 아거반과 라무반 친구들이 시장 놀이에서 출발해 직접 기획한 작은 전시회이자 가게예요. 어떤 물건을 팔지, 몇 개를 만들지, 가격표는 어떻게 붙일지 모두 아이들이 함께 정했어요.
            </p>
            <Link to="/about" className="inline-flex items-center gap-1 font-bold text-ink hover:underline">
              준비 과정 보기 <ArrowRight />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}
