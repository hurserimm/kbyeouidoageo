import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useCart } from '../lib/cart'
import { clearRememberedOrders } from '../lib/myOrders'
import type { OrderSummary } from '../lib/types'
import { useSite } from '../lib/site'
import { Check } from '../components/Icons'
import { SiteImage } from '../components/SiteImage'
import { OrderSummaryView } from '../components/OrderSummaryView'
import { Alert, Empty } from '../components/States'

export default function OrderComplete() {
  const { settings } = useSite()
  const navigate = useNavigate()
  const cart = useCart()
  const state = useLocation().state as { order?: OrderSummary; cheer?: 'saved' | 'failed' } | null
  const order = state?.order
  const cheer = state?.cheer

  if (!order)
    return (
      <Empty title="주문 정보가 없어요">
        <p>주문 내역은 주문번호와 확인번호로 다시 볼 수 있어요.</p>
        <Link to="/order/lookup" className="btn-primary mt-4">
          주문 조회하기
        </Link>
      </Empty>
    )

  // 주문 내용을 확인한 뒤, 다음 사람이 같은 기기로 주문할 수 있도록 화면 · 기록을 비움
  const resetAll = () => {
    const message = [
      '주문번호를 기록하셨나요?',
      '초기화하면 이 화면의 주문 내용이 사라지고 처음 화면으로 돌아가요.',
      '(주문은 그대로 접수되어 있어요)',
    ].join('\n')
    if (!order.demo && !confirm(message)) return
    cart.clear()
    clearRememberedOrders()
    navigate('/', { replace: true, state: null })
  }

  return (
    <div className="container-page max-w-2xl pt-12 sm:pt-16">
      <div className="text-center">
        {settings.orderCompleteImage ? (
          <SiteImage path={settings.orderCompleteImage} className="mx-auto h-32 w-32 animate-pop rounded-3xl" />
        ) : (
          <div className="mx-auto flex h-16 w-16 animate-pop items-center justify-center rounded-full bg-sun">
            <Check className="h-8 w-8" />
          </div>
        )}
        <h1 className="section-title mt-5">{order.demo ? '데모 주문이 완료됐어요' : settings.orderCompleteTitle}</h1>
        <p className="mt-2 whitespace-pre-line text-ink-soft">
          {order.demo ? '데모 모드라 이 주문은 저장되지 않았어요.' : settings.orderCompleteMessage}
        </p>
      </div>

      {cheer === 'saved' && (
        <div className="mt-6 rounded-2xl bg-sun/40 px-5 py-4 text-center font-bold" role="status">
          💌 <span className="whitespace-pre-line">{settings.cheerThanks}</span>
        </div>
      )}
      {cheer === 'failed' && (
        <div className="mt-6">
          <Alert>주문은 접수됐지만 응원의 말을 저장하지 못했어요. 잠시 후 선생님께 직접 전해 주세요.</Alert>
        </div>
      )}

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
        <button type="button" className="btn-ghost flex-1" onClick={resetAll}>
          초기화하고 처음으로
        </button>
        <Link to="/market" className="btn-ghost flex-1">
          쇼핑 계속하기
        </Link>
        {!order.demo && (
          <Link to={`/order/lookup?no=${encodeURIComponent(order.order_no)}`} className="btn-primary flex-1">
            주문 조회 · 취소
          </Link>
        )}
      </div>
      <p className="mt-3 text-center text-xs text-ink-mute">
        여러 가족이 같은 기기로 주문한다면, 확인 후 <b>초기화</b>를 눌러 다음 분께 넘겨 주세요.
      </p>
    </div>
  )
}
