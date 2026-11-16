import { remainingStock, type Product } from './types'

export interface CartRow {
  product: Product
  quantity: number
  /** 이 상품에 담을 수 있는 최대 수량 (재고 · 1인 제한 중 작은 값) */
  max: number
  problem: string | null
}

export function buildRows(lines: { product_id: string; quantity: number }[], products: Product[]) {
  const rows: CartRow[] = []
  const missing: string[] = []
  for (const l of lines) {
    const product = products.find((p) => p.id === l.product_id)
    if (!product) {
      missing.push(l.product_id)
      continue
    }
    const max = Math.min(remainingStock(product), product.max_per_child)
    let problem: string | null = null
    if (max <= 0) problem = '품절되었어요'
    else if (l.quantity > max)
      problem =
        remainingStock(product) < product.max_per_child
          ? `남은 수량이 ${remainingStock(product)}개예요`
          : `유아 1명당 ${product.max_per_child}개까지 주문할 수 있어요`
    rows.push({ product, quantity: l.quantity, max, problem })
  }
  return { rows, missing }
}
