import { useMemo, useState } from 'react'
import { adminDeleteOrders, adminListOrders, adminResetAllOrders, adminSetOrderStatus, adminUpdateMemo } from '../../lib/adminApi'
import { errorMessage } from '../../lib/errors'
import { cx, dateTime } from '../../lib/format'
import { childLabel, childLabels, downloadOrdersExcel } from '../../lib/orderUtils'
import { CLASS_NAMES, ORDER_STATUS_LABEL, itemLabel, type AdminOrder, type OrderStatus } from '../../lib/types'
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
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [deleting, setDeleting] = useState(false)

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

  // 화면에 보이는(필터된) 주문 중 체크한 것만 삭제 대상
  const selectedVisible = filtered.filter((o) => selected.has(o.id))
  const allVisibleChecked = filtered.length > 0 && selectedVisible.length === filtered.length
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  const toggleAll = () => setSelected(allVisibleChecked ? new Set() : new Set(filtered.map((o) => o.id)))

  const onDeleteSelected = async () => {
    const list = selectedVisible
    if (list.length === 0) return
    const preview = list.slice(0, 5).map((o) => o.order_no).join(', ') + (list.length > 5 ? ` 외 ${list.length - 5}건` : '')
    const message = [
      `고른 주문 ${list.length}건을 완전히 삭제할까요?`,
      `(${preview})`,
      '',
      '· 목록에서 사라지고 되돌릴 수 없어요.',
      '· 이 주문들이 차지하던 재고는 다시 채워져요.',
    ].join('\n')
    if (!confirm(message)) return
    setDeleting(true)
    setMsg(null)
    try {
      const n = await adminDeleteOrders(list.map((o) => o.id))
      setSelected(new Set())
      setMsg({ tone: 'success', text: `주문 ${n}건을 삭제했어요. 재고도 되돌렸어요.` })
      reload()
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    } finally {
      setDeleting(false)
    }
  }

  const onResetAll = async () => {
    if (orders.length === 0) return setMsg({ tone: 'success', text: '지울 주문이 없어요.' })
    const message = [
      '⚠️ 전체 주문 초기화',
      '',
      `모든 주문 ${orders.length}건을 완전히 삭제하고, 모든 상품의 재고를 처음 상태로 되돌려요.`,
      '되돌릴 수 없으니 먼저 엑셀을 내려받아 두세요.',
      '(상품 · 사진 · 사이트 설정은 그대로예요)',
      '',
      '계속하려면 "주문초기화"를 입력하세요.',
    ].join('\n')
    const typed = prompt(message)
    if (typed === null) return
    if (typed.trim() !== '주문초기화') return setMsg({ tone: 'error', text: '확인 문구가 달라 초기화하지 않았어요.' })
    setDeleting(true)
    setMsg(null)
    try {
      const n = await adminResetAllOrders('주문초기화')
      setSelected(new Set())
      setMsg({ tone: 'success', text: `주문 ${n}건을 모두 지우고 재고를 처음 상태로 되돌렸어요.` })
      reload()
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    } finally {
      setDeleting(false)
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
        <div className="flex flex-wrap gap-2 [&>*]:whitespace-nowrap">
          <button type="button" className="btn-ghost btn-sm" onClick={() => (setMsg(null), reload())} disabled={loading}>
            새로고침
          </button>
          <button type="button" className="btn-primary btn-sm" onClick={onExport} disabled={exporting}>
            {exporting ? '만드는 중…' : `엑셀 다운로드 (${filtered.length}건)`}
          </button>
          <button type="button" className="btn-danger btn-sm" onClick={onResetAll} disabled={deleting || orders.length === 0}>
            전체 주문 초기화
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

      {selectedVisible.length > 0 && (
        <div className="sticky top-28 z-20 mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white">
          <span className="font-bold">{selectedVisible.length}건 선택됨</span>
          <button type="button" className="rounded-full bg-berry px-4 py-1.5 font-bold text-white disabled:opacity-50" onClick={onDeleteSelected} disabled={deleting}>
            {deleting ? '삭제 중…' : '선택한 주문 삭제'}
          </button>
          <button type="button" className="font-bold underline" onClick={() => setSelected(new Set())}>
            선택 해제
          </button>
          <span className="text-xs text-white/60">취소와 달리 목록에서 완전히 사라져요.</span>
        </div>
      )}

      {filtered.length === 0 ? (
        <p className="py-16 text-center text-ink-soft">조건에 맞는 주문이 없어요.</p>
      ) : (
        <div className="mt-4 overflow-hidden rounded-3xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="hidden bg-cream text-left text-xs text-ink-soft md:table-header-group">
              <tr>
                <th className="w-10 py-3 pl-4">
                  <input type="checkbox" className="h-4 w-4 accent-ink" checked={allVisibleChecked} onChange={toggleAll} aria-label="보이는 주문 모두 선택" />
                </th>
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
                    <td className="md:py-3 md:pl-4 md:align-top">
                      <label className="inline-flex items-center gap-2 text-xs text-ink-mute">
                        <input type="checkbox" className="h-4 w-4 accent-ink" checked={selected.has(o.id)} onChange={() => toggle(o.id)} aria-label={`${o.order_no} 선택`} />
                        <span className="md:hidden">선택</span>
                      </label>
                    </td>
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
                            {itemLabel(i)} <b>×{i.quantity}</b>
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
