export const CLASS_NAMES = ['비비반', '키키반', '아거반', '라무반'] as const
export type ClassName = (typeof CLASS_NAMES)[number]

export type OrderStatus = 'received' | 'ready' | 'completed' | 'cancelled'
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  received: '접수',
  ready: '준비완료',
  completed: '수령완료',
  cancelled: '취소',
}

export interface Category {
  id: number
  name: string
  sort_order: number
  /** 유아 1명당 이 카테고리 상품을 합쳐서 최대 몇 개 (null = 제한 없음) */
  max_per_child: number | null
}

export interface Product {
  id: string
  category_id: number | null
  name: string
  description: string
  price: number
  stock_total: number
  sold_count: number
  max_per_child: number
  images: string[]
  /** 상세페이지 아래쪽에 세로로 크게 보이는 사진 */
  detail_images: string[]
  /** 옵션 (색깔 · 모양 등). 비어 있으면 옵션 없는 상품 */
  options: ProductOption[]
  is_published: boolean
  is_featured: boolean
  sort_order: number
  created_at?: string
  updated_at?: string
}

export interface ProductOption {
  id: string
  name: string
  stock_total: number
  sold_count: number
  sort_order: number
}

export const remainingStock = (p: Pick<Product, 'stock_total' | 'sold_count'>) =>
  Math.max(p.stock_total - p.sold_count, 0)
export const isSoldOut = (p: Pick<Product, 'stock_total' | 'sold_count'>) => remainingStock(p) <= 0

/** Supabase 응답(product_options 포함)을 Product 모양으로 */
export function normalizeProduct(raw: unknown): Product {
  const r = raw as Product & { product_options?: ProductOption[] | null }
  const { product_options, ...rest } = r
  const options = [...(product_options ?? r.options ?? [])].sort((a, b) => a.sort_order - b.sort_order)
  return { ...rest, detail_images: r.detail_images ?? [], options }
}

/** 주문 상품 이름 + 옵션 (예: "키링 (빨강)") */
export const itemLabel = (i: { product_name: string; option_name?: string | null }) =>
  i.option_name ? `${i.product_name} (${i.option_name})` : i.product_name

export interface OrderItemSummary {
  product_id: string
  product_name: string
  option_name?: string | null
  unit_price: number
  quantity: number
}

/** 보호자에게 보여주는 주문 요약 (place_order / lookup_order 결과) */
export interface OrderSummary {
  order_no: string
  class_name: ClassName
  child_name: string | null
  status: OrderStatus
  created_at: string
  cancelled_at: string | null
  items: OrderItemSummary[]
  duplicate?: boolean
  demo?: boolean
}

export interface PlayRecord {
  id: string
  title: string
  record_date: string
  cover_image: string | null
  images: string[]
  child_quotes: string
  play_process: string
  teacher_support: string
  teacher_evaluation: string
  is_published: boolean
  sort_order: number
  created_at?: string
}

/** 관리자 주문 목록 행 */
export interface AdminOrder {
  id: string
  order_no: string
  class_name: ClassName
  child_name: string | null
  child_key: string | null
  status: OrderStatus
  cancelled_at: string | null
  cancelled_by: 'guardian' | 'admin' | null
  admin_memo: string
  personal_data_purged_at: string | null
  created_at: string
  order_items: { id: number; product_id: string; product_name: string; option_name: string | null; unit_price: number; quantity: number }[]
}
