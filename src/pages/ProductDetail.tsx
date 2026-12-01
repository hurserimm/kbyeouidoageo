import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { fetchCategories, fetchProduct, fetchProducts } from '../lib/api'
import { useCart } from '../lib/cart'
import { cx, won } from '../lib/format'
import { productImageUrl } from '../lib/images'
import { isSoldOut, remainingStock } from '../lib/types'
import { useAsync } from '../lib/useAsync'
import { useKeys } from '../lib/useKeys'
import { useSite } from '../lib/site'
import { ArrowLeft, Check } from '../components/Icons'
import { PhotoThumbs } from '../components/PhotoThumbs'
import { ProductImage } from '../components/ProductImage'
import { QuantityStepper } from '../components/QuantityStepper'
import { Empty, ErrorBox, Loading } from '../components/States'
import { SoldOutOverlay } from '../components/SoldOut'

/** 장바구니에 담은 직후 뜨는 창: 장바구니로 이동 / 계속 둘러보기 */
function AddedDialog({ productName, optionName, onClose, onGo }: { productName: string; optionName: string; onClose: () => void; onGo: () => void }) {
  const goRef = useRef<HTMLButtonElement>(null)
  useEffect(() => goRef.current?.focus(), [])
  useKeys(true, { Escape: onClose })
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="added-title"
        className="w-full max-w-sm animate-rise rounded-3xl bg-white p-6 text-center shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-sun">
          <Check className="h-7 w-7" />
        </span>
        <p id="added-title" className="mt-4 text-lg font-extrabold">
          장바구니에 담았어요!
        </p>
        <p className="mt-1 text-sm text-ink-soft">
          {productName}
          {optionName ? ` (${optionName})` : ''}
        </p>
        <p className="mt-4 font-bold">장바구니로 이동하시겠어요?</p>
        <div className="mt-5 grid gap-2">
          <button ref={goRef} type="button" className="btn-primary w-full" onClick={onGo}>
            장바구니로 이동
          </button>
          <button type="button" className="btn-ghost w-full" onClick={onClose}>
            계속 둘러보기
          </button>
        </div>
      </div>
    </div>
  )
}

export default function ProductDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { settings } = useSite()
  const { data: product, loading, error, reload } = useAsync(() => fetchProduct(id), [id])
  const categories = useAsync(fetchCategories)
  const allProducts = useAsync(fetchProducts)
  const cart = useCart()
  const [qty, setQty] = useState(1)
  const [active, setActive] = useState(0)
  const [added, setAdded] = useState<string | null>(null)
  const [optionId, setOptionId] = useState<string | null>(null)
  const [optionError, setOptionError] = useState(false)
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

  const hasOptions = product.options.length > 0
  const option = product.options.find((o) => o.id === optionId) ?? null
  // 1인 제한은 상품 단위 (모든 옵션 합계)
  const inCartTotal = cart.lines.filter((l) => l.product_id === product.id).reduce((s, l) => s + l.quantity, 0)
  const inCartThis = cart.lines.find((l) => l.product_id === product.id && l.option_id === (option?.id ?? null))?.quantity ?? 0
  const left = remainingStock(product)
  const soldOut = isSoldOut(product)
  const category = categories.data?.find((c) => c.id === product.category_id)
  // 카테고리 1인 제한: 장바구니에 담긴 같은 카테고리 상품 수량 합계를 뺌
  const catOf = (pid: string) => (pid === product.id ? product.category_id : (allProducts.data?.find((p) => p.id === pid)?.category_id ?? null))
  const inCartCategory = category ? cart.lines.filter((l) => catOf(l.product_id) === category.id).reduce((s, l) => s + l.quantity, 0) : 0
  const categoryLeft = category?.max_per_child ? Math.max(category.max_per_child - inCartCategory, 0) : Infinity
  const limitLeft = Math.min(Math.max(product.max_per_child - inCartTotal, 0), categoryLeft)
  const stockLeft = option ? Math.min(remainingStock(option) - inCartThis, left - inCartTotal) : left - inCartTotal
  const canAdd = Math.max(0, Math.min(stockLeft, limitLeft))
  const images = product.images.length > 0 ? product.images : ['']
  const showStock = settings.showStock

  const goTo = (i: number) => {
    setActive(i)
    const el = scroller.current
    if (el) el.scrollTo({ left: el.clientWidth * i, behavior: 'smooth' })
  }

  const onAdd = () => {
    if (hasOptions && !option) {
      setOptionError(true)
      return
    }
    if (canAdd <= 0) return
    cart.add(product.id, option?.id ?? null, Math.min(qty, canAdd))
    setQty(1)
    setAdded(option ? option.name : '')
  }

  return (
    <div className="container-page pt-6 sm:pt-10">
      <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1 text-sm font-bold text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> 뒤로
      </button>

      <div className="mt-4 grid gap-8 md:grid-cols-2 md:gap-12">
        {/* 사진 (잘리지 않게 전체가 보이도록) */}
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
          <PhotoThumbs count={images.length} active={active} onSelect={goTo} render={(i) => <ProductImage path={images[i]} name={product.name} />} />
        </div>

        {/* 정보 */}
        <div className="md:pt-4">
          {category && <p className="text-sm font-bold text-sky">{category.name}</p>}
          <h1 className="mt-1 font-display text-4xl leading-tight sm:text-5xl">{product.name}</h1>
          <p className="mt-3 text-2xl font-extrabold">{won(product.price)}</p>

          {product.description && <p className="mt-6 whitespace-pre-line leading-relaxed text-ink-soft">{product.description}</p>}

          {/* 옵션 고르기 */}
          {hasOptions && !soldOut && (
            <fieldset className="mt-8">
              <legend className="label">
                옵션 선택 <span className="text-berry">*</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {product.options.map((o) => {
                  const oLeft = remainingStock(o)
                  const off = oLeft <= 0
                  return (
                    <label
                      key={o.id}
                      className={cx(
                        'flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border-2 px-4 py-2 font-bold transition has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-sky',
                        off ? 'cursor-not-allowed border-line bg-cream text-ink-mute line-through' : optionId === o.id ? 'border-ink bg-sun' : 'border-line bg-white hover:border-ink',
                      )}
                    >
                      <input
                        type="radio"
                        name="option"
                        className="sr-only"
                        disabled={off}
                        checked={optionId === o.id}
                        onChange={() => {
                          setOptionId(o.id)
                          setOptionError(false)
                          setAdded(null)
                          setQty(1)
                        }}
                      />
                      {o.name}
                      {off ? (
                        <span className="text-xs font-semibold text-berry no-underline">품절</span>
                      ) : (
                        showStock && <span className="text-xs font-semibold text-ink-mute">{oLeft}개 남음</span>
                      )}
                    </label>
                  )
                })}
              </div>
              {optionError && <p className="mt-2 text-sm font-semibold text-berry">옵션을 먼저 골라 주세요.</p>}
            </fieldset>
          )}

          <dl className="mt-8 divide-y divide-line rounded-2xl border border-line bg-white text-sm">
            <div className="flex justify-between px-5 py-3">
              <dt className="text-ink-mute">구매 제한</dt>
              <dd className="font-bold">
                유아 1명당 최대 {product.max_per_child}개{hasOptions && product.max_per_child > 1 ? ' (옵션 합계)' : ''}
              </dd>
            </div>
            {category?.max_per_child && (
              <div className="flex justify-between gap-3 px-5 py-3">
                <dt className="shrink-0 text-ink-mute">종류별 제한</dt>
                <dd className="text-right font-bold">
                  ‘{category.name}’ 상품을 합쳐서 1명당 최대 {category.max_per_child}개
                </dd>
              </div>
            )}
            {(showStock || soldOut) && (
              <div className="flex justify-between px-5 py-3">
                <dt className="text-ink-mute">남은 수량</dt>
                <dd className={cx('font-bold', soldOut && 'text-berry')}>{soldOut ? '품절' : `${left}개`}</dd>
              </div>
            )}
            {inCartTotal > 0 && (
              <div className="flex justify-between px-5 py-3">
                <dt className="text-ink-mute">장바구니</dt>
                <dd className="font-bold">{inCartTotal}개 담김</dd>
              </div>
            )}
          </dl>
          {settings.limitNote && <p className="mt-2 whitespace-pre-line text-xs text-ink-mute">{settings.limitNote}</p>}

          <div className="mt-8">
            {soldOut ? (
              <button type="button" className="btn w-full bg-line text-ink-mute" disabled>
                {settings.soldOutButton}
              </button>
            ) : limitLeft === 0 ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-ink-soft">
                  {categoryLeft === 0 && product.max_per_child - inCartTotal > 0
                    ? `‘${category?.name}’ 종류 상품을 장바구니에 이미 최대 수량만큼 담았어요.`
                    : '장바구니에 담을 수 있는 최대 수량을 담았어요.'}
                </p>
                <Link to="/cart" className="btn-primary w-full">
                  장바구니 보기
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <QuantityStepper value={Math.max(1, Math.min(qty, canAdd || 1))} max={Math.max(canAdd, 1)} onChange={setQty} />
                <button type="button" className="btn-primary flex-1" onClick={onAdd} disabled={(!hasOptions || !!option) && canAdd === 0}>
                  {hasOptions && !option ? '옵션을 고르고 담기' : canAdd === 0 ? '이 옵션은 더 담을 수 없어요' : '장바구니 담기'}
                </button>
              </div>
            )}
          </div>

          {/* 담은 직후: 장바구니로 갈지 묻는 창 */}
          {added !== null && <AddedDialog productName={product.name} optionName={added} onClose={() => setAdded(null)} onGo={() => navigate('/cart')} />}
        </div>
      </div>

      {/* 상세페이지 사진: 올린 크기 그대로 세로로 */}
      {product.detail_images.length > 0 && (
        <section className="mx-auto mt-16 max-w-3xl" aria-label="상품 상세 설명">
          <h2 className="mb-6 border-b-2 border-ink pb-3 text-center text-lg font-extrabold">상품 자세히 보기</h2>
          <div className="space-y-4">
            {product.detail_images.map((p, i) => (
              <img key={p} src={productImageUrl(p)} alt={`${product.name} 상세 ${i + 1}`} loading="lazy" decoding="async" className="mx-auto block h-auto max-w-full rounded-2xl" />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
