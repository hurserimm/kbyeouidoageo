import { CLASS_NAMES, ORDER_STATUS_LABEL, itemLabel, type AdminOrder } from './types'

/**
 * 유아 구분 라벨.
 * 같은 학급·같은 이름인데 확인번호가 달라 다른 유아로 구분된 경우 "(A)", "(B)" 를 붙입니다.
 */
export function childLabels(orders: AdminOrder[]): Map<string, string> {
  const byName = new Map<string, string[]>()
  for (const o of orders) {
    if (!o.child_key || !o.child_name) continue
    const k = `${o.class_name}|${o.child_name}`
    const keys = byName.get(k) ?? []
    if (!keys.includes(o.child_key)) keys.push(o.child_key)
    byName.set(k, keys)
  }
  const labels = new Map<string, string>()
  for (const [k, keys] of byName) {
    const name = k.split('|')[1]
    keys.forEach((key, i) => labels.set(key, keys.length > 1 ? `${name} (${String.fromCharCode(65 + i)})` : name))
  }
  return labels
}

export const childLabel = (o: AdminOrder, labels: Map<string, string>) =>
  o.personal_data_purged_at ? '(삭제됨)' : (o.child_key && labels.get(o.child_key)) || o.child_name || '-'

export interface CountByClass {
  total: number
  byClass: Record<string, number>
}

export interface ProductTotal extends CountByClass {
  product_id: string
  product_name: string
  /** 옵션 이름별 수량 (옵션 상품만) */
  options: Map<string, CountByClass>
}

const emptyCount = (): CountByClass => ({ total: 0, byClass: Object.fromEntries(CLASS_NAMES.map((c) => [c, 0])) })

/** 상품별 · 학급별 주문 수량 (취소 제외) */
export function productTotals(orders: AdminOrder[]): ProductTotal[] {
  const map = new Map<string, ProductTotal>()
  for (const o of orders) {
    if (o.status === 'cancelled') continue
    for (const it of o.order_items) {
      const t = map.get(it.product_id) ?? { product_id: it.product_id, product_name: it.product_name, options: new Map(), ...emptyCount() }
      t.total += it.quantity
      t.byClass[o.class_name] = (t.byClass[o.class_name] ?? 0) + it.quantity
      if (it.option_name) {
        const oc = t.options.get(it.option_name) ?? emptyCount()
        oc.total += it.quantity
        oc.byClass[o.class_name] = (oc.byClass[o.class_name] ?? 0) + it.quantity
        t.options.set(it.option_name, oc)
      }
      map.set(it.product_id, t)
    }
  }
  return [...map.values()].sort((a, b) => a.product_name.localeCompare(b.product_name, 'ko'))
}

/** 엑셀 다운로드 (주문내역 / 상품별 집계 / 유아별 수령 목록) */
export async function downloadOrdersExcel(orders: AdminOrder[], allOrders: AdminOrder[]) {
  const XLSX = await import('xlsx')
  const labels = childLabels(allOrders)
  const fmt = (iso: string) => new Date(iso).toLocaleString('ko-KR')

  const detail = orders.flatMap((o) =>
    o.order_items.map((it) => ({
      주문번호: o.order_no,
      주문일시: fmt(o.created_at),
      학급: o.class_name,
      유아이름: childLabel(o, labels),
      상태: ORDER_STATUS_LABEL[o.status],
      상품명: it.product_name,
      옵션: it.option_name ?? '',
      수량: it.quantity,
      단가: it.unit_price,
      메모: o.admin_memo,
    })),
  )

  const totals = productTotals(orders).flatMap((t) => [
    {
      상품명: t.product_name,
      ...Object.fromEntries(CLASS_NAMES.map((c) => [c, t.byClass[c] ?? 0])),
      합계: t.total,
    },
    ...[...t.options].map(([name, oc]) => ({
      상품명: `  └ ${name}`,
      ...Object.fromEntries(CLASS_NAMES.map((c) => [c, oc.byClass[c] ?? 0])),
      합계: oc.total,
    })),
  ])

  // 유아별 수령 목록 (취소 제외, 같은 유아의 여러 주문 합산)
  const perChild = new Map<string, { 학급: string; 유아이름: string; items: Map<string, number> }>()
  for (const o of orders) {
    if (o.status === 'cancelled') continue
    const key = o.child_key ?? o.id
    const row = perChild.get(key) ?? { 학급: o.class_name, 유아이름: childLabel(o, labels), items: new Map() }
    for (const it of o.order_items) row.items.set(itemLabel(it), (row.items.get(itemLabel(it)) ?? 0) + it.quantity)
    perChild.set(key, row)
  }
  const children = [...perChild.values()]
    .sort((a, b) => CLASS_NAMES.indexOf(a.학급 as never) - CLASS_NAMES.indexOf(b.학급 as never) || a.유아이름.localeCompare(b.유아이름, 'ko'))
    .map((r) => ({
      학급: r.학급,
      유아이름: r.유아이름,
      주문상품: [...r.items].map(([n, q]) => `${n} ×${q}`).join(', '),
      총수량: [...r.items.values()].reduce((s, q) => s + q, 0),
      수령확인: '',
    }))

  const wb = XLSX.utils.book_new()
  const add = (rows: object[], name: string, widths: number[]) => {
    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ 안내: '데이터가 없습니다' }])
    ws['!cols'] = widths.map((wch) => ({ wch }))
    XLSX.utils.book_append_sheet(wb, ws, name)
  }
  add(detail, '주문내역', [14, 20, 8, 12, 9, 24, 12, 6, 6, 24])
  add(totals, '상품별 집계', [24, 8, 8, 8, 8, 8])
  add(children, '유아별 수령목록', [8, 12, 50, 8, 10])

  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '')
  XLSX.writeFile(wb, `보고사고전시회_주문내역_${stamp}.xlsx`)
}
