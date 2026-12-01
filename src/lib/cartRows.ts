import { lineKey, type CartLine } from './cart'
import { remainingStock, type Category, type Product, type ProductOption } from './types'

/** 카테고리 제한 계산을 위해 상품의 카테고리를 붙인 장바구니 줄 */
export type CatLine = CartLine & { category_id: number | null }

export interface CartRow {
  key: string
  product: Product
  option: ProductOption | null
  quantity: number
  /** 이 줄에 담을 수 있는 최대 수량 (재고 · 상품 1인 제한 · 카테고리 1인 제한 중 가장 작은 값, 다른 줄 포함) */
  max: number
  problem: string | null
}

/**
 * 한 줄(상품 + 옵션)에 담을 수 있는 수량 계산: 재고 · 상품 1인 제한 · 카테고리 1인 제한.
 * 같은 상품의 다른 옵션 줄, 같은 카테고리의 다른 상품 줄 수량을 함께 뺌.
 */
export function lineLimit(
  line: { product_id: string; option_id: string | null },
  lines: CatLine[],
  product: Product,
  option: ProductOption | null,
  categories: Category[],
) {
  const others = lines.filter((x) => lineKey(x) !== lineKey(line))
  const sameProduct = others.filter((x) => x.product_id === product.id).reduce((s, x) => s + x.quantity, 0)
  const stockLeft = Math.min(remainingStock(product) - sameProduct, option ? remainingStock(option) : Infinity)
  const productLeft = product.max_per_child - sameProduct
  const category = categories.find((c) => c.id === product.category_id) ?? null
  let categoryLeft = Infinity
  if (category?.max_per_child) {
    const sameCategory = others
      .filter((x) => x.category_id === category.id)
      .reduce((s, x) => s + x.quantity, 0)
    categoryLeft = category.max_per_child - sameCategory
  }
  return { stockLeft: Math.max(stockLeft, 0), productLeft: Math.max(productLeft, 0), categoryLeft: Math.max(categoryLeft, 0), category, sameProduct }
}

export function buildRows(lines: CartLine[], products: Product[], categories: Category[] = [], showStock = false) {
  const rows: CartRow[] = []
  const missing: string[] = []
  // 카테고리 계산용: 각 줄에 상품의 카테고리를 붙여 둠
  const withCat: CatLine[] = lines.map((l) => ({ ...l, category_id: products.find((p) => p.id === l.product_id)?.category_id ?? null }))
  for (const l of withCat) {
    const product = products.find((p) => p.id === l.product_id)
    // 옵션 상품인데 옵션이 없거나(삭제됨) 옵션 없는 상품에 옵션이 붙은 줄은 제거
    const option = product && l.option_id ? (product.options.find((o) => o.id === l.option_id) ?? null) : null
    if (!product || (product.options.length > 0 ? !option : !!l.option_id)) {
      missing.push(lineKey(l))
      continue
    }
    const { stockLeft, productLeft, categoryLeft, category, sameProduct } = lineLimit(l, withCat, product, option, categories)
    const max = Math.min(stockLeft, productLeft, categoryLeft)
    let problem: string | null = null
    if (stockLeft <= 0 && sameProduct === 0) problem = '품절'
    else if (l.quantity > max) {
      if (max === stockLeft) problem = showStock ? `남은 수량이 ${stockLeft}개예요` : '남은 수량이 부족해요'
      else if (max === productLeft) problem = `유아 1명당 ${product.max_per_child}개까지 주문할 수 있어요${sameProduct ? ' (다른 옵션 포함)' : ''}`
      else problem = `‘${category?.name}’ 종류는 유아 1명당 합쳐서 ${category?.max_per_child}개까지예요`
    }
    rows.push({ key: lineKey(l), product, option, quantity: l.quantity, max, problem })
  }
  return { rows, missing }
}
