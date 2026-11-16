import { useMemo, useState } from 'react'
import { adminListOrders, adminSetOrderStatus, adminUpdateMemo } from '../../lib/adminApi'
import { errorMessage } from '../../lib/errors'
import { cx, dateTime } from '../../lib/format'
import { childLabel, childLabels, downloadOrdersExcel } from '../../lib/orderUtils'
import { CLASS_NAMES, ORDER_STATUS_LABEL, type AdminOrder, type OrderStatus } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { StatusBadge } from '../../components/OrderSummaryView'
import { Alert, ErrorBox, Loading } from '../../components/States'

const STATUSES = Object.keys(ORDER_STATUS_LABEL) as OrderStatus[]

export default function AdminOrders() {
  const { data, loading, error, reload } = useAsync(adminListOrders)
  const [cls, setCls] = useState('')
  const [status, setStatus] = useState('')
  const [product, setProduct] = useState('')
  const [q, setQ] = useState('')
  const [child, setChild] = useState<{ key: string; label: string } | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [exporting, setExporting] = useState(false)

  const orders = useMemo(() => data ?? [], [data])
  const labels = useMemo(() => childLabels(orders), [orders])
  const productOptions = useMemo(() => {
    const m = new Map<string, string>()
    orders.forEach((o) => o.order_items.forEach((i) => m.set(i.product_id, i.product_name)))
    return [...m].sort((a, b) => a[1].localeCompare(b[1], 'ko'))
  }, [orders])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return orders.filter(
      (o) =>
        (!cls || o.class_name === cls) &&
        (!status || o.status === status) &&
        (!product || o.order_items.some((i) => i.product_id === product)) &&
        (!child || o.child_key === child.key) &&
        (!term || o.order_no.toLowerCase().includes(term) || (o.child_name ?? '').toLowerCase().includes(term)),
    )
  }, [orders, cls, status, product, child, q])

  if (loading && !data) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const changeStatus = async (o: AdminOrder, next: OrderStatus) => {
    if (next === o.status) return
    if (next === 'cancelled' && !confirm(`${o.order_no} 주문을 취소할까요? 재고가 다시 채워집니다.`)) return
    setBusyId(o.id)
    setMsg(null)
    try {
      await adminSetOrderStatus(o.id, next)
      setMsg({ tone: 'success', text: `${o.order_no} → ${ORDER_STATUS_LABEL[next]}` })
      reload()
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    } finally {
      setBusyId(null)
    }
  }

  const editMemo = async (o: AdminOrder) => {
    const memo = prompt('메모 (관리자만 볼 수 있어요)', o.admin_memo)
    if (memo === null) return
    try {
      await adminUpdateMemo(o.id, memo.slice(0, 1000))
      reload()
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    }
  }

  const onExport = async () => {
    setExporting(true)
    try {
      await downloadOrdersExcel(filtered, orders)
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    } finally {
      setExporting(false)
    }
  }

  const active = orders.filter((o) => o.status !== 'cancelled')
  const sel = 'field py-2.5 text-sm'

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">주문 관리</h1>
          <p className="mt-1 text-sm text-ink-soft">
            전체 {orders.length}건 · 유효 {active.length}건 · 취소 {orders.length - active.length}건
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost btn-sm" onClick={reload} disabled={loading}>
            새로고침
          </button>
          <button type="button" className="btn-primary btn-sm" onClick={onExport} disabled={exporting}>
            {exporting ? '만드는 중…' : `엑셀 다운로드 (${filtered.length}건)`}
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-2 rounded-3xl bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input className={sel} placeholder="유아 이름 · 주문번호 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="검색" />
        <select className={sel} value={cls} onChange={(e) => setCls(e.target.value)} aria-label="학급">
          <option value="">전체 학급</option>
          {CLASS_NAMES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select className={sel} value={product} onChange={(e) => setProduct(e.target.value)} aria-label="상품">
          <option value="">전체 상품</option>
          {productOptions.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <select className={sel} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="상태">
          <option value="">전체 상태</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {ORDER_STATUS_LABEL[s]}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="rounded-2xl border-2 border-line px-4 py-2.5 text-sm font-bold hover:border-ink"
          onClick={() => {
            setQ('')
            setCls('')
            setProduct('')
            setStatus('')
            setChild(null)
          }}
        >
          필터 초기화
        </button>
      </div>

      {child && (
        <div className="mt-3 flex items-center gap-2 text-sm">
          <span className="badge bg-sun text-ink">유아: {child.label}</span>
          <button type="button" className="font-bold underline" onClick={() => setChild(null)}>
            해제
          </button>
        </div>
      )}
      {msg && (
        <div className="mt-3">
          <Alert tone={msg.tone}>{msg.text}</Alert>
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="py-16 text-center text-ink-soft">조건에 맞는 주문이 없어요.</p>
      ) : (
        <div className="mt-4 overflow-hidden rounded-3xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="hidden bg-cream text-left text-xs text-ink-soft md:table-header-group">
              <tr>
                <th className="px-4 py-3">주문번호 / 일시</th>
                <th className="px-4 py-3">학급 · 유아</th>
                <th className="px-4 py-3">상품</th>
                <th className="px-4 py-3">상태</th>
                <th className="px-4 py-3">메모</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((o) => {
                const label = childLabel(o, labels)
                return (
                  <tr key={o.id} className={cx('grid gap-2 p-4 md:table-row md:p-0', o.status === 'cancelled' && 'bg-cream/50 text-ink-mute')}>
                    <td className="md:px-4 md:py-3 md:align-top">
                      <p className="font-mono font-bold">{o.order_no}</p>
                      <p className="text-xs text-ink-mute">{dateTime(o.created_at)}</p>
                    </td>
                    <td className="md:px-4 md:py-3 md:align-top">
                      <span className="mr-1 font-semibold">{o.class_name}</span>
                      {o.child_key && !o.personal_data_purged_at ? (
                        <button type="button" className="font-bold underline decoration-sun-deep decoration-2 underline-offset-4" onClick={() => setChild({ key: o.child_key!, label: `${o.class_name} ${label}` })}>
                          {label}
                        </button>
                      ) : (
                        <span>{label}</span>
                      )}
                    </td>
                    <td className="md:px-4 md:py-3 md:align-top">
                      <ul>
                        {o.order_items.map((i) => (
                          <li key={i.id}>
                            {i.product_name} <b>×{i.quantity}</b>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="md:px-4 md:py-3 md:align-top">
                      <div className="flex items-center gap-2">
                        <StatusBadge status={o.status} />
                        <select
                          className="rounded-xl border border-line bg-white px-2 py-1.5 text-sm"
                          value={o.status}
                          disabled={busyId === o.id}
                          onChange={(e) => changeStatus(o, e.target.value as OrderStatus)}
                          aria-label={`${o.order_no} 상태 변경`}
                        >
                          {STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {ORDER_STATUS_LABEL[s]}
                            </option>
                          ))}
                        </select>
                      </div>
                      {o.cancelled_by && <p className="mt-1 text-xs">{o.cancelled_by === 'guardian' ? '보호자 취소' : '교사 취소'}</p>}
                    </td>
                    <td className="md:px-4 md:py-3 md:align-top">
                      <button type="button" className="text-left text-xs text-ink-soft hover:text-ink" onClick={() => editMemo(o)}>
                        {o.admin_memo || <span className="underline">+ 메모</span>}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
