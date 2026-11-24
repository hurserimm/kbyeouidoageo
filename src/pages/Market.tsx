import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { fetchCategories, fetchProducts } from '../lib/api'
import { cx } from '../lib/format'
import { isSoldOut } from '../lib/types'
import { useAsync } from '../lib/useAsync'
import { useSite } from '../lib/site'
import { ProductCard } from '../components/ProductCard'
import { Empty, ErrorBox, Loading } from '../components/States'
import { Showcase } from '../components/Showcase'
import { SiteImage } from '../components/SiteImage'

export default function Market() {
  const { settings } = useSite()
  const [params, setParams] = useSearchParams()
  const selected = params.get('c') ?? 'all'
  const hideSoldOut = params.get('soldout') === 'hide'

  const products = useAsync(fetchProducts)
  const categories = useAsync(fetchCategories)

  const list = useMemo(() => {
    let l = products.data ?? []
    if (selected !== 'all') l = l.filter((p) => String(p.category_id) === selected)
    if (hideSoldOut) l = l.filter((p) => !isSoldOut(p))
    // 품절 상품은 뒤로
    return [...l].sort((a, b) => Number(isSoldOut(a)) - Number(isSoldOut(b)))
  }, [products.data, selected, hideSoldOut])

  const usedCats = (categories.data ?? []).filter((c) => (products.data ?? []).some((p) => p.category_id === c.id))

  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value === null) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }

  const chip = (active: boolean) =>
    cx(
      'shrink-0 rounded-full border-2 px-4 py-2 text-sm font-bold transition',
      active ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink',
    )

  return (
    <>
    <div className="container-page pt-10 sm:pt-14">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-extrabold tracking-widest text-sky">MARKET</p>
          <h1 className="section-title mt-1">{settings.marketTitle}</h1>
          <p className="mt-2 whitespace-pre-line text-ink-soft">{settings.marketDescription}</p>
        </div>
        <SiteImage path={settings.marketImage} className="aspect-[16/9] w-full shrink-0 rounded-3xl md:w-80" />
      </div>

      <div className="sticky top-16 z-20 -mx-4 mt-6 bg-cream/95 px-4 py-3 backdrop-blur sm:top-20 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="카테고리">
          <button type="button" role="tab" aria-selected={selected === 'all'} className={chip(selected === 'all')} onClick={() => set('c', null)}>
            전체
          </button>
          {usedCats.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={selected === String(c.id)}
              className={chip(selected === String(c.id))}
              onClick={() => set('c', String(c.id))}
            >
              {c.name}
            </button>
          ))}
          <label className="ml-auto flex shrink-0 cursor-pointer items-center gap-2 pl-3 text-sm font-semibold text-ink-soft">
            <input
              type="checkbox"
              className="h-4 w-4 accent-ink"
              checked={hideSoldOut}
              onChange={(e) => set('soldout', e.target.checked ? 'hide' : null)}
            />
            품절 숨기기
          </label>
        </div>
      </div>

      {products.loading ? (
        <Loading />
      ) : products.error ? (
        <ErrorBox error={products.error} onRetry={products.reload} />
      ) : list.length === 0 ? (
        <Empty title="여기엔 아직 상품이 없어요" />
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 sm:gap-x-6 lg:grid-cols-4">
          {list.map((p) => (
            <ProductCard key={p.id} product={p} categoryName={categories.data?.find((c) => c.id === p.category_id)?.name} />
          ))}
        </div>
      )}
    </div>

    {/* 이런 물건을 팔아요! (구경용, 주문 불가) */}
    <Showcase className="mt-20" />
    </>
  )
}
