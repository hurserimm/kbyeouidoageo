import { Fragment, useMemo } from 'react'
import { adminListOrders, adminListProducts } from '../../lib/adminApi'
import { productTotals } from '../../lib/orderUtils'
import { CLASS_NAMES, remainingStock } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { ErrorBox, Loading } from '../../components/States'

export default function AdminSummary() {
  const orders = useAsync(adminListOrders)
  const products = useAsync(adminListProducts)
  const totals = useMemo(() => productTotals(orders.data ?? []), [orders.data])

  if (orders.loading || products.loading) return <Loading />
  if (orders.error || products.error) return <ErrorBox error={orders.error ?? products.error} onRetry={() => (orders.reload(), products.reload())} />

  const list = products.data ?? []
  const active = (orders.data ?? []).filter((o) => o.status !== 'cancelled')
  const classCount = Object.fromEntries(CLASS_NAMES.map((c) => [c, active.filter((o) => o.class_name === c).length]))
  const children = new Set(active.map((o) => o.child_key ?? o.id)).size

  return (
    <div>
      <h1 className="font-display text-3xl">주문 집계</h1>
      <p className="mt-1 text-sm text-ink-soft">취소된 주문은 제외한 수량이에요.</p>

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Stat label="유효 주문" value={`${active.length}건`} />
        <Stat label="주문한 유아" value={`${children}명`} />
        {CLASS_NAMES.map((c) => (
          <Stat key={c} label={c} value={`${classCount[c]}건`} />
        ))}
      </div>

      <div className="mt-6 overflow-x-auto rounded-3xl border border-line bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-cream text-left text-xs text-ink-soft">
            <tr>
              <th className="px-4 py-3">상품</th>
              {CLASS_NAMES.map((c) => (
                <th key={c} className="px-3 py-3 text-right">
                  {c}
                </th>
              ))}
              <th className="px-3 py-3 text-right">주문 합계</th>
              <th className="px-3 py-3 text-right">총 재고</th>
              <th className="px-4 py-3 text-right">남은 수량</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line tabular-nums">
            {list.map((p) => {
              const t = totals.find((x) => x.product_id === p.id)
              const left = remainingStock(p)
              return (
                <Fragment key={p.id}>
                  <tr>
                    <td className="px-4 py-3 font-bold">
                      {p.name}
                      {!p.is_published && <span className="badge ml-2 bg-line text-ink-soft">비공개</span>}
                    </td>
                    {CLASS_NAMES.map((c) => (
                      <td key={c} className="px-3 py-3 text-right">
                        {t?.byClass[c] || '-'}
                      </td>
                    ))}
                    <td className="px-3 py-3 text-right font-extrabold">{t?.total ?? 0}</td>
                    <td className="px-3 py-3 text-right">{p.stock_total}</td>
                    <td className={`px-4 py-3 text-right font-bold ${left === 0 ? 'text-berry' : ''}`}>{left === 0 ? '품절' : left}</td>
                  </tr>
                  {p.options.map((o) => {
                    const oc = t?.options.get(o.name)
                    const oLeft = remainingStock(o)
                    return (
                      <tr key={o.id} className="bg-cream/40 text-ink-soft">
                        <td className="py-2 pl-8 pr-4">└ {o.name}</td>
                        {CLASS_NAMES.map((c) => (
                          <td key={c} className="px-3 py-2 text-right">
                            {oc?.byClass[c] || '-'}
                          </td>
                        ))}
                        <td className="px-3 py-2 text-right font-bold text-ink">{oc?.total ?? 0}</td>
                        <td className="px-3 py-2 text-right">{o.stock_total}</td>
                        <td className={`px-4 py-2 text-right font-bold ${oLeft === 0 ? 'text-berry' : ''}`}>{oLeft === 0 ? '품절' : oLeft}</td>
                      </tr>
                    )
                  })}
                </Fragment>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-4">
      <p className="text-xs font-bold text-ink-mute">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums">{value}</p>
    </div>
  )
}
