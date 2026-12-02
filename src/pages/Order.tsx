import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { fetchCategories, fetchProducts, placeOrder } from '../lib/api'
import { useSite } from '../lib/site'
import { lineKey, useCart } from '../lib/cart'
import { buildRows } from '../lib/cartRows'
import { IS_DEMO } from '../lib/config'
import { errorMessage } from '../lib/errors'
import { cx, uuid, won } from '../lib/format'
import { rememberOrder } from '../lib/myOrders'
import { CLASS_NAMES, type ClassName } from '../lib/types'
import { useAsync } from '../lib/useAsync'
import { addCheer } from '../lib/cheers'
import { CheerDialog, type CheerInput } from '../components/CheerDialog'
import { PrivacyNotice } from '../components/PrivacyNotice'
import { Alert, ErrorBox, Loading } from '../components/States'

export default function Order() {
  const cart = useCart()
  const navigate = useNavigate()
  const { data: products, loading, error, reload } = useAsync(fetchProducts)
  const categories = useAsync(fetchCategories)
  const { settings } = useSite()

  const [className, setClassName] = useState<ClassName | ''>('')
  const [childName, setChildName] = useState('')
  const [pin, setPin] = useState('')
  const [consent, setConsent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [touched, setTouched] = useState(false)
  const [asking, setAsking] = useState(false)

  // 같은 주문 내용에 대해서는 같은 요청 ID 사용 → 버튼 연타/재시도 시 중복 주문 방지
  const signature = useMemo(
    () => JSON.stringify([...cart.lines].sort((a, b) => lineKey(a).localeCompare(lineKey(b)))) + className + childName.trim() + pin,
    [cart.lines, className, childName, pin],
  )
  const requestId = useRef(uuid())
  const lastSignature = useRef(signature)
  useEffect(() => {
    if (lastSignature.current !== signature) {
      lastSignature.current = signature
      requestId.current = uuid()
    }
  }, [signature])

  if (cart.lines.length === 0 && !submitting) return <Navigate to="/cart" replace />
  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const { rows } = buildRows(cart.lines, products ?? [], categories.data ?? [], settings.showStock)
  const cartProblem = rows.some((r) => r.problem) || rows.length !== cart.lines.length

  const nameOk = childName.trim().length >= 1 && childName.trim().length <= 20
  const pinOk = /^\d{4}$/.test(pin)
  const valid = className !== '' && nameOk && pinOk && consent && !cartProblem

  const resetForm = () => {
    if (!confirm('입력한 학급 · 이름 · 확인번호 · 동의를 모두 지울까요? (장바구니는 그대로예요)')) return
    setClassName('')
    setChildName('')
    setPin('')
    setConsent(false)
    setTouched(false)
    setSubmitError(null)
  }

  // '주문 확정' → 입력 확인 후 응원의 말 창 열기 (실제 주문은 창에서 고른 뒤)
  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!valid || submitting || !className) return
    setSubmitError(null)
    setAsking(true)
  }

  const placeWithCheer = async (cheer: CheerInput | null) => {
    if (!className || submitting) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const order = await placeOrder({
        requestId: requestId.current,
        className,
        childName: childName.trim(),
        pin,
        items: rows.map((r) => ({ product_id: r.product.id, option_id: r.option?.id ?? null, quantity: r.quantity })),
        privacyConsent: consent,
      })
      if (!order.demo) rememberOrder(order.order_no)
      // 응원 저장은 주문과 별개: 실패해도 주문은 그대로 완료
      let cheerResult: 'saved' | 'failed' | undefined
      if (cheer) {
        try {
          await addCheer(order.order_no, pin, cheer.nickname, cheer.message)
          cheerResult = 'saved'
        } catch {
          cheerResult = 'failed'
        }
      }
      cart.clear()
      navigate('/order/complete', { replace: true, state: { order, cheer: cheerResult } })
    } catch (err) {
      setAsking(false)
      setSubmitError(errorMessage(err))
      setSubmitting(false)
      reload()
    }
  }

  return (
    <form onSubmit={onSubmit} className="container-page max-w-3xl pt-10 sm:pt-14" noValidate>
      <p className="text-sm font-extrabold tracking-widest text-sky">ORDER</p>
      <h1 className="section-title mt-1">주문서 작성</h1>

      {/* 1. 자녀 정보 */}
      <section className="card mt-8 p-6 sm:p-8">
        <h2 className="text-lg font-extrabold">1. 자녀 정보</h2>

        <fieldset className="mt-5">
          <legend className="label">자녀 학급</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CLASS_NAMES.map((c) => (
              <label
                key={c}
                className={cx(
                  'flex h-14 cursor-pointer items-center justify-center rounded-2xl border-2 text-base font-bold transition has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-sky',
                  className === c ? 'border-ink bg-sun' : 'border-line bg-white hover:border-ink',
                )}
              >
                <input type="radio" name="class" value={c} className="sr-only" checked={className === c} onChange={() => setClassName(c)} />
                {c}
              </label>
            ))}
          </div>
          {touched && className === '' && <p className="mt-2 text-sm font-semibold text-berry">학급을 선택해 주세요.</p>}
        </fieldset>

        <div className="mt-6">
          <label htmlFor="child-name" className="label">
            자녀 이름
          </label>
          <input
            id="child-name"
            className="field"
            value={childName}
            onChange={(e) => setChildName(e.target.value)}
            maxLength={20}
            autoComplete="off"
            placeholder="예) 김하늘"
          />
          {touched && !nameOk && <p className="mt-2 text-sm font-semibold text-berry">자녀 이름을 입력해 주세요.</p>}
        </div>

        <div className="mt-6">
          <label htmlFor="pin" className="label">
            보호자 확인번호 <span className="font-normal text-ink-mute">(숫자 4자리)</span>
          </label>
          <input
            id="pin"
            className="field max-w-48 text-center text-xl font-bold tracking-[0.5em]"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            placeholder="0000"
            aria-describedby="pin-help"
          />
          <ul id="pin-help" className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">
            <li>보호자 휴대폰 번호 뒷자리 4자리처럼 기억하기 쉬운 번호를 정해 주세요.</li>
            <li>
              <b>주문 조회·취소</b>할 때 주문번호와 함께 필요해요.
            </li>
            <li>같은 반에 이름이 같은 친구가 있어도 확인번호로 구분해요. 추가 주문할 때도 <b>같은 번호</b>를 써 주세요.</li>
          </ul>
          {touched && !pinOk && <p className="mt-2 text-sm font-semibold text-berry">숫자 4자리를 입력해 주세요.</p>}
        </div>
      </section>

      {/* 2. 주문 상품 */}
      <section className="card mt-6 p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">2. 주문 상품 확인</h2>
          <Link to="/cart" className="text-sm font-bold text-ink-soft underline underline-offset-4">
            수정
          </Link>
        </div>
        <ul className="mt-4 divide-y divide-line">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0">
                <span className="font-bold">{r.product.name}</span>
                {r.option && <span className="ml-1.5 text-sm font-semibold text-ink-soft">({r.option.name})</span>}
                {r.problem && <span className="ml-2 text-sm font-bold text-berry">{r.problem}</span>}
              </span>
              <span className="shrink-0 tabular-nums">
                {r.quantity}개 · {won(r.product.price * r.quantity)}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex justify-between border-t-2 border-ink pt-4 font-extrabold">
          <span>합계</span>
          <span>{won(rows.reduce((s, r) => s + r.product.price * r.quantity, 0))}</span>
        </div>
        {cartProblem && (
          <div className="mt-4">
            <Alert>장바구니에서 수량을 고친 뒤 다시 주문해 주세요.</Alert>
          </div>
        )}
      </section>

      {/* 3. 개인정보 */}
      <section className="card mt-6 p-6 sm:p-8">
        <h2 className="text-lg font-extrabold">3. 개인정보 수집·이용 동의</h2>
        <div className="mt-4 rounded-2xl bg-cream p-5">
          <PrivacyNotice />
        </div>
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-line bg-white p-4 has-[:checked]:border-ink">
          <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-ink" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span className="font-bold">위 내용을 확인했으며, 개인정보 수집·이용에 동의합니다. (필수)</span>
        </label>
        {touched && !consent && <p className="mt-2 text-sm font-semibold text-berry">동의해야 주문할 수 있어요.</p>}
      </section>

      {submitError && (
        <div className="mt-6">
          <Alert>{submitError}</Alert>
        </div>
      )}
      {IS_DEMO && (
        <div className="mt-6">
          <Alert tone="info">데모 모드예요. 주문 확정을 눌러도 서버에 저장되지 않아요.</Alert>
        </div>
      )}

      <div className="mt-6 flex gap-2">
        <button type="button" className="btn-ghost shrink-0 py-4" onClick={resetForm} disabled={submitting}>
          초기화
        </button>
        <button type="submit" className="btn-primary flex-1 py-4 text-lg" disabled={submitting || cartProblem}>
          {submitting ? '주문을 보내는 중…' : '주문 확정'}
        </button>
      </div>

      {/* 주문 확정 전: 응원의 말 남길지 묻기 (선택) */}
      {asking && <CheerDialog submitting={submitting} onConfirm={placeWithCheer} onClose={() => setAsking(false)} />}
    </form>
  )
}
