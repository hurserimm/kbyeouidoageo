import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { fetchCategories, fetchProducts } from '../lib/api'
import { useCart } from '../lib/cart'
import { won } from '../lib/format'
import { buildRows } from '../lib/cartRows'
import { useAsync } from '../lib/useAsync'
import { useSite } from '../lib/site'
import { XIcon } from '../components/Icons'
import { ProductImage } from '../components/ProductImage'
import { QuantityStepper } from '../components/QuantityStepper'
import { Empty, ErrorBox, Loading } from '../components/States'

export default function Cart() {
  const cart = useCart()
  const { settings } = useSite()
  const navigate = useNavigate()
  const { data: products, loading, error, reload } = useAsync(fetchProducts)
  const categories = useAsync(fetchCategories)

  const { rows, missing } = buildRows(cart.lines, products ?? [], categories.data ?? [], settings.showStock)

  // 판매 중지/삭제된 상품은 장바구니에서 자동으로 제거
  useEffect(() => {
    if (products) missing.forEach((key) => cart.remove(key))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products, missing.join()])

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const hasProblem = rows.some((r) => r.problem)
  const totalQty = rows.reduce((s, r) => s + r.quantity, 0)
  const totalPrice = rows.reduce((s, r) => s + r.quantity * r.product.price, 0)

  return (
    <div className="container-page max-w-3xl pt-10 sm:pt-14">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-extrabold tracking-widest text-sky">CART</p>
          <h1 className="section-title mt-1">장바구니</h1>
        </div>
        {rows.length > 0 && (
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => confirm('장바구니에 담은 상품을 모두 뺄까요?') && cart.clear()}
          >
            장바구니 비우기
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <Empty title="장바구니가 비어 있어요">
          <Link to="/market" className="btn-primary mt-4">
            상품 보러 가기
          </Link>
        </Empty>
      ) : (
        <>
          <ul className="mt-8 divide-y divide-line rounded-3xl border border-line bg-white">
            {rows.map((r) => (
              <li key={r.key} className="flex gap-4 p-4 sm:p-5">
                <Link to={`/market/${r.product.id}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-line bg-white sm:h-28 sm:w-28">
                  <ProductImage path={r.product.images[0]} name={r.product.name} />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link to={`/market/${r.product.id}`} className="font-bold hover:underline">
                        {r.product.name}
                      </Link>
                      {r.option && (
                        <p className="mt-0.5">
                          <span className="badge bg-cream-deep text-ink">옵션: {r.option.name}</span>
                        </p>
                      )}
                      <p className="text-sm text-ink-mute">
                        {won(r.product.price)} · 1명당 최대 {r.product.max_per_child}개
                      </p>
                    </div>
                    <button
                      type="button"
                      className="-mr-2 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-mute hover:bg-cream hover:text-ink"
                      onClick={() => cart.remove(r.key)}
                      aria-label={`${r.product.name}${r.option ? ` (${r.option.name})` : ''} 삭제`}
                    >
                      <XIcon />
                    </button>
                  </div>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                    {r.problem === '품절' ? (
                      <span className="badge bg-berry text-white">{settings.soldOutLabel}</span>
                    ) : (
                      <QuantityStepper
                        value={Math.min(r.quantity, Math.max(r.max, 1))}
                        max={Math.max(r.max, 1)}
                        onChange={(n) => cart.setQuantity(r.key, n)}
                        label={`${r.product.name} 수량`}
                      />
                    )}
                    {r.problem && (
                      <span className="text-sm font-bold text-berry">
                        {r.problem}
                        {r.max > 0 && (
                          <button type="button" className="ml-2 underline" onClick={() => cart.setQuantity(r.key, r.max)}>
                            {settings.showStock ? `${r.max}개로 맞추기` : '주문 가능한 만큼으로 맞추기'}
                          </button>
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-6 rounded-3xl bg-white p-6">
            <div className="flex justify-between text-ink-soft">
              <span>총 수량</span>
              <span className="font-bold text-ink">{totalQty}개</span>
            </div>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-ink-soft">결제 금액</span>
              <span className="text-2xl font-extrabold">{won(totalPrice)}</span>
            </div>
            <p className="mt-3 text-xs text-ink-mute">실제 결제는 없어요. 주문하면 선생님께 신청 내용이 전달돼요.</p>
            {hasProblem && <p className="mt-4 text-sm font-bold text-berry">빨간 글씨로 표시된 상품의 수량을 고쳐 주세요.</p>}
            <button type="button" className="btn-primary mt-5 w-full" disabled={hasProblem} onClick={() => navigate('/order')}>
              주문하기
            </button>
          </div>
        </>
      )}
    </div>
  )
}
