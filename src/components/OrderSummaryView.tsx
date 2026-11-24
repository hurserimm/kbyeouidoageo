import { dateTime, won } from '../lib/format'
import { ORDER_STATUS_LABEL, itemLabel, type OrderSummary } from '../lib/types'
import { cx } from '../lib/format'

export function StatusBadge({ status }: { status: OrderSummary['status'] }) {
  const cls = {
    received: 'bg-sky text-white',
    ready: 'bg-sun text-ink',
    completed: 'bg-leaf text-white',
    cancelled: 'bg-line text-ink-soft',
  }[status]
  return <span className={cx('badge', cls)}>{ORDER_STATUS_LABEL[status]}</span>
}

export function OrderSummaryView({ order }: { order: OrderSummary }) {
  const total = order.items.reduce((s, i) => s + i.unit_price * i.quantity, 0)
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-ink px-6 py-5 text-white">
        <div>
          <p className="text-xs font-semibold text-white/60">주문번호</p>
          <p className="font-mono text-2xl font-bold tracking-wider text-sun select-all">{order.order_no}</p>
        </div>
        <StatusBadge status={order.status} />
      </div>
      <dl className="grid grid-cols-[6rem_1fr] gap-y-2 px-6 py-5 text-sm">
        <dt className="text-ink-mute">학급</dt>
        <dd className="font-bold">{order.class_name}</dd>
        <dt className="text-ink-mute">유아 이름</dt>
        <dd className="font-bold">{order.child_name ?? '(삭제됨)'}</dd>
        <dt className="text-ink-mute">주문 일시</dt>
        <dd>{dateTime(order.created_at)}</dd>
        {order.cancelled_at && (
          <>
            <dt className="text-ink-mute">취소 일시</dt>
            <dd>{dateTime(order.cancelled_at)}</dd>
          </>
        )}
      </dl>
      <ul className="divide-y divide-line border-t border-line px-6">
        {order.items.map((i, n) => (
          <li key={n} className="flex justify-between gap-3 py-3">
            <span className="font-semibold">{itemLabel(i)}</span>
            <span className="shrink-0 tabular-nums">
              {i.quantity}개 · {won(i.unit_price * i.quantity)}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex justify-between border-t-2 border-ink px-6 py-4 font-extrabold">
        <span>합계</span>
        <span>{won(total)}</span>
      </div>
    </div>
  )
}
