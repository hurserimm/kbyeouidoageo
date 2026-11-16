import { Link, useLocation } from 'react-router-dom'
import type { OrderSummary } from '../lib/types'
import { useSite } from '../lib/site'
import { Check } from '../components/Icons'
import { OrderSummaryView } from '../components/OrderSummaryView'
import { Alert, Empty } from '../components/States'

export default function OrderComplete() {
  const { settings } = useSite()
  const order = (useLocation().state as { order?: OrderSummary } | null)?.order

  if (!order)
    return (
      <Empty title="주문 정보가 없어요">
        <p>주문 내역은 주문번호와 확인번호로 다시 볼 수 있어요.</p>
        <Link to="/order/lookup" className="btn-primary mt-4">
          주문 조회하기
        </Link>
      </Empty>
    )

  return (
    <div className="container-page max-w-2xl pt-12 sm:pt-16">
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 animate-pop items-center justify-center rounded-full bg-sun">
          <Check className="h-8 w-8" />
        </div>
        <h1 className="section-title mt-5">{order.demo ? '데모 주문이 완료됐어요' : settings.orderCompleteTitle}</h1>
        <p className="mt-2 whitespace-pre-line text-ink-soft">
          {order.demo ? '데모 모드라 이 주문은 저장되지 않았어요.' : settings.orderCompleteMessage}
        </p>
      </div>

      <div className="mt-8">
        <OrderSummaryView order={order} />
      </div>

      {!order.demo && (
        <div className="mt-6 space-y-3">
          <Alert tone="info">
            <b>주문번호를 꼭 기록해 두세요.</b> (화면 캡처 추천) 주문 조회·취소할 때 주문번호와 보호자 확인번호가 필요해요.
          </Alert>
          {order.duplicate && <Alert tone="info">같은 주문이 이미 접수되어 있어 새로 접수하지 않았어요.</Alert>}
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link to="/market" className="btn-ghost flex-1">
          쇼핑 계속하기
        </Link>
        {!order.demo && (
          <Link to={`/order/lookup?no=${encodeURIComponent(order.order_no)}`} className="btn-primary flex-1">
            주문 조회 · 취소
          </Link>
        )}
      </div>
    </div>
  )
}
