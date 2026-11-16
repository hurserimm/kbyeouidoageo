import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fetchCategories, fetchProduct } from '../lib/api'
import { useCart } from '../lib/cart'
import { cx, won } from '../lib/format'
import { isSoldOut, remainingStock } from '../lib/types'
import { useAsync } from '../lib/useAsync'
import { useSite } from '../lib/site'
import { ArrowLeft, Check } from '../components/Icons'
import { ProductImage } from '../components/ProductImage'
import { QuantityStepper } from '../components/QuantityStepper'
import { Empty, ErrorBox, Loading } from '../components/States'
import { SoldOutOverlay } from '../components/SoldOut'

export default function ProductDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { settings } = useSite()
  const { data: product, loading, error, reload } = useAsync(() => fetchProduct(id), [id])
  const categories = useAsync(fetchCategories)
  const cart = useCart()
  const [qty, setQty] = useState(1)
  const [active, setActive] = useState(0)
  const [added, setAdded] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!product)
    return (
      <Empty title="상품을 찾을 수 없어요">
        <Link to="/market" className="btn-ghost btn-sm mt-4">
          상품 목록으로
        </Link>
      </Empty>
    )

  const inCart = cart.lines.find((l) => l.product_id === product.id)?.quantity ?? 0
  const left = remainingStock(product)
  const soldOut = isSoldOut(product)
  const canAdd = Math.max(0, Math.min(left, product.max_per_child) - inCart)
  const images = product.images.length > 0 ? product.images : ['']
  const category = categories.data?.find((c) => c.id === product.category_id)

  const goTo = (i: number) => {
    setActive(i)
    const el = scroller.current
    if (el) el.scrollTo({ left: el.clientWidth * i, behavior: 'smooth' })
  }

  const onAdd = () => {
    if (canAdd <= 0) return
    cart.add(product.id, Math.min(qty, canAdd))
    setQty(1)
    setAdded(true)
  }

  return (
    <div className="container-page pt-6 sm:pt-10">
      <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm font-bold text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> 뒤로
      </button>

      <div className="mt-4 grid gap-8 md:grid-cols-2 md:gap-12">
        {/* 사진 */}
        <div>
          <div
            ref={scroller}
            className="flex aspect-square snap-x snap-mandatory overflow-x-auto overflow-y-hidden rounded-3xl border border-line bg-white [scrollbar-width:none]"
            onScroll={(e) => {
              const el = e.currentTarget
              setActive(Math.round(el.scrollLeft / el.clientWidth))
            }}
          >
            {images.map((src, i) => (
              <div key={i} className="relative h-full w-full shrink-0 snap-center">
                <ProductImage path={src || undefined} name={product.name} sizes="(min-width: 768px) 50vw, 100vw" />
                {soldOut && <SoldOutOverlay large />}
              </div>
            ))}
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {images.map((src, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => goTo(i)}
                  className={cx(
                    'h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 transition sm:h-20 sm:w-20',
                    active === i ? 'border-ink' : 'border-transparent opacity-60 hover:opacity-100',
                  )}
                  aria-label={`${i + 1}번째 사진 보기`}
                >
                  <ProductImage path={src} name={product.name} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 정보 */}
        <div className="md:pt-4">
          {category && <p className="text-sm font-bold text-sky">{category.name}</p>}
          <h1 className="mt-1 font-display text-4xl leading-tight sm:text-5xl">{product.name}</h1>
          <p className="mt-3 text-2xl font-extrabold">{won(product.price)}</p>

          {product.description && <p className="mt-6 whitespace-pre-line leading-relaxed text-ink-soft">{product.description}</p>}

          <dl className="mt-8 divide-y divide-line rounded-2xl border border-line bg-white text-sm">
            <div className="flex justify-between px-5 py-3">
              <dt className="text-ink-mute">구매 제한</dt>
              <dd className="font-bold">유아 1명당 최대 {product.max_per_child}개</dd>
            </div>
            <div className="flex justify-between px-5 py-3">
              <dt className="text-ink-mute">남은 수량</dt>
              <dd className={cx('font-bold', soldOut && 'text-berry')}>{soldOut ? '품절' : `${left}개`}</dd>
            </div>
            {inCart > 0 && (
              <div className="flex justify-between px-5 py-3">
                <dt className="text-ink-mute">장바구니</dt>
                <dd className="font-bold">{inCart}개 담김</dd>
              </div>
            )}
          </dl>
          {settings.limitNote && <p className="mt-2 whitespace-pre-line text-xs text-ink-mute">{settings.limitNote}</p>}

          <div className="mt-8">
            {soldOut ? (
              <button type="button" className="btn w-full bg-line text-ink-mute" disabled>
                {settings.soldOutButton}
              </button>
            ) : canAdd === 0 ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-ink-soft">장바구니에 담을 수 있는 최대 수량을 담았어요.</p>
                <Link to="/cart" className="btn-primary w-full">
                  장바구니 보기
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <QuantityStepper value={Math.min(qty, canAdd)} max={canAdd} onChange={setQty} />
                <button type="button" className="btn-primary flex-1" onClick={onAdd}>
                  장바구니 담기
                </button>
              </div>
            )}
          </div>

          {added && (
            <div className="mt-4 flex animate-rise items-center justify-between gap-3 rounded-2xl bg-ink px-5 py-4 text-white" role="status">
              <span className="flex items-center gap-2 font-bold">
                <Check className="h-5 w-5 text-sun" /> 장바구니에 담았어요
              </span>
              <Link to="/cart" className="shrink-0 text-sm font-bold text-sun underline underline-offset-4">
                바로 가기
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
