import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { cancelOrder, lookupOrder } from '../lib/api'
import { IS_DEMO } from '../lib/config'
import { errorMessage } from '../lib/errors'
import { getRememberedOrders } from '../lib/myOrders'
import type { OrderSummary } from '../lib/types'
import { OrderSummaryView } from '../components/OrderSummaryView'
import { Alert } from '../components/States'

export default function OrderLookup() {
  const [params] = useSearchParams()
  const remembered = getRememberedOrders()
  const [orderNo, setOrderNo] = useState(params.get('no') ?? remembered[0] ?? '')
  const [pin, setPin] = useState('')
  const [order, setOrder] = useState<OrderSummary | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [confirming, setConfirming] = useState(false)

  const onLookup = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    setOrder(null)
    setConfirming(false)
    try {
      setOrder(await lookupOrder(orderNo, pin))
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setBusy(false)
    }
  }

  const onCancel = async () => {
    setBusy(true)
    setMessage(null)
    try {
      setOrder(await cancelOrder(orderNo, pin))
      setMessage({ tone: 'success', text: '주문이 취소되었어요. 상품 재고도 다시 채워졌어요.' })
    } catch (err) {
      setMessage({ tone: 'error', text: errorMessage(err) })
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <div className="container-page max-w-2xl pt-10 sm:pt-14">
      <p className="text-sm font-extrabold tracking-widest text-sky">MY ORDER</p>
      <h1 className="section-title mt-1">주문 조회 · 취소</h1>
      <p className="mt-2 text-ink-soft">주문할 때 받은 주문번호와 직접 정한 보호자 확인번호를 입력해 주세요.</p>

      {IS_DEMO && (
        <div className="mt-6">
          <Alert tone="info">데모 모드에서는 주문이 저장되지 않아 조회할 수 없어요.</Alert>
        </div>
      )}

      <form onSubmit={onLookup} className="card mt-8 grid gap-5 p-6 sm:grid-cols-[1fr_10rem_auto] sm:items-end sm:p-8">
        <div>
          <label htmlFor="order-no" className="label">
            주문번호
          </label>
          <input
            id="order-no"
            className="field font-mono uppercase"
            value={orderNo}
            onChange={(e) => setOrderNo(e.target.value.toUpperCase())}
            placeholder="BG-XXXX-XXXX"
            autoComplete="off"
            list="remembered-orders"
            required
          />
          <datalist id="remembered-orders">
            {remembered.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </div>
        <div>
          <label htmlFor="lookup-pin" className="label">
            확인번호
          </label>
          <input
            id="lookup-pin"
            className="field text-center tracking-[0.4em]"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric"
            type="password"
            autoComplete="off"
            placeholder="••••"
            required
          />
        </div>
        <button type="submit" className="btn-primary" disabled={busy || orderNo.trim().length < 5 || pin.length !== 4}>
          조회
        </button>
      </form>

      {message && (
        <div className="mt-6">
          <Alert tone={message.tone}>{message.text}</Alert>
        </div>
      )}

      {order && (
        <div className="mt-6 animate-rise">
          <OrderSummaryView order={order} />
          {order.status === 'received' && (
            <div className="mt-4 rounded-3xl bg-white p-6">
              {confirming ? (
                <div className="space-y-3">
                  <p className="font-bold">정말 이 주문을 취소할까요? 취소 후에는 되돌릴 수 없어요.</p>
                  <div className="flex gap-2">
                    <button type="button" className="btn-danger flex-1" onClick={onCancel} disabled={busy}>
                      네, 취소할게요
                    </button>
                    <button type="button" className="btn-ghost flex-1" onClick={() => setConfirming(false)} disabled={busy}>
                      아니요
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-ink-soft">‘접수’ 상태일 때만 직접 취소할 수 있어요.</p>
                  <button type="button" className="btn-danger btn-sm" onClick={() => setConfirming(true)}>
                    주문 취소
                  </button>
                </div>
              )}
            </div>
          )}
          {(order.status === 'ready' || order.status === 'completed') && (
            <p className="mt-4 text-sm text-ink-soft">선생님이 이미 상품을 준비했어요. 변경이 필요하면 담임 선생님께 말씀해 주세요.</p>
          )}
        </div>
      )}
    </div>
  )
}
