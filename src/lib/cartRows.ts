import { lineKey, type CartLine } from './cart'
import { remainingStock, type Product, type ProductOption } from './types'

export interface CartRow {
  key: string
  product: Product
  option: ProductOption | null
  quantity: number
  /** 이 줄에 담을 수 있는 최대 수량 (재고 · 1인 제한 중 작은 값, 같은 상품의 다른 옵션 줄 포함) */
  max: number
  problem: string | null
}

export function buildRows(lines: CartLine[], products: Product[]) {
  const rows: CartRow[] = []
  const missing: string[] = []
  for (const l of lines) {
    const product = products.find((p) => p.id === l.product_id)
    // 옵션 상품인데 옵션이 없거나(삭제됨) 옵션 없는 상품에 옵션이 붙은 줄은 제거
    const option = product && l.option_id ? (product.options.find((o) => o.id === l.option_id) ?? null) : null
    if (!product || (product.options.length > 0 ? !option : !!l.option_id)) {
      missing.push(lineKey(l))
      continue
    }
    // 1인 제한은 상품 단위: 같은 상품의 다른 옵션 줄 수량을 뺌
    const others = lines.filter((x) => x.product_id === l.product_id && lineKey(x) !== lineKey(l)).reduce((s, x) => s + x.quantity, 0)
    const stockLeft = Math.min(remainingStock(product), option ? remainingStock(option) : Infinity)
    const limitLeft = Math.max(product.max_per_child - others, 0)
    const max = Math.max(Math.min(stockLeft, limitLeft), 0)
    let problem: string | null = null
    if (stockLeft <= 0) problem = '품절'
    else if (l.quantity > max)
      problem = stockLeft < limitLeft ? `남은 수량이 ${stockLeft}개예요` : `유아 1명당 ${product.max_per_child}개까지 주문할 수 있어요${others ? ' (다른 옵션 포함)' : ''}`
    rows.push({ key: lineKey(l), product, option, quantity: l.quantity, max, problem })
  }
  return { rows, missing }
}
