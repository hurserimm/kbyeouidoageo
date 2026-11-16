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
  is_published: boolean
  is_featured: boolean
  sort_order: number
  created_at?: string
  updated_at?: string
}

export const remainingStock = (p: Pick<Product, 'stock_total' | 'sold_count'>) =>
  Math.max(p.stock_total - p.sold_count, 0)
export const isSoldOut = (p: Pick<Product, 'stock_total' | 'sold_count'>) => remainingStock(p) <= 0

export interface OrderItemSummary {
  product_id: string
  product_name: string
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
  order_items: { id: number; product_id: string; product_name: string; unit_price: number; quantity: number }[]
}
