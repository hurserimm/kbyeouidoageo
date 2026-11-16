import { IS_DEMO } from './config'
import { MOCK_CATEGORIES, MOCK_PLAY_RECORDS, MOCK_PRODUCTS } from './mock'
import { AppError, requireSupabase } from './supabase'
import { toAppError } from './errors'
import type { Category, ClassName, OrderSummary, PlayRecord, Product } from './types'
import { remainingStock } from './types'

const PRODUCT_COLUMNS =
  'id, category_id, name, description, price, stock_total, sold_count, max_per_child, images, is_published, is_featured, sort_order'
const RECORD_COLUMNS =
  'id, title, record_date, cover_image, images, child_quotes, play_process, teacher_support, teacher_evaluation, is_published, sort_order'

// 데모 모드: 메모리에만 존재 (새로고침하면 초기화, 서버 저장 없음)
const demoProducts = MOCK_PRODUCTS.map((p) => ({ ...p }))

export async function fetchCategories(): Promise<Category[]> {
  if (IS_DEMO) return MOCK_CATEGORIES
  const { data, error } = await requireSupabase()
    .from('categories')
    .select('id, name, sort_order')
    .order('sort_order')
    .order('id')
  if (error) throw toAppError(error)
  return data
}

export async function fetchProducts(): Promise<Product[]> {
  if (IS_DEMO) return demoProducts.map((p) => ({ ...p }))
  const { data, error } = await requireSupabase()
    .from('products')
    .select(PRODUCT_COLUMNS)
    .eq('is_published', true)
    .order('sort_order')
    .order('created_at')
  if (error) throw toAppError(error)
  return data as Product[]
}

export async function fetchProduct(id: string): Promise<Product | null> {
  if (IS_DEMO) return demoProducts.find((p) => p.id === id) ?? null
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null
  const { data, error } = await requireSupabase()
    .from('products')
    .select(PRODUCT_COLUMNS)
    .eq('id', id)
    .eq('is_published', true)
    .maybeSingle()
  if (error) throw toAppError(error)
  return data as Product | null
}

export interface PlaceOrderInput {
  requestId: string
  className: ClassName
  childName: string
  pin: string
  items: { product_id: string; quantity: number }[]
  privacyConsent: boolean
}

export async function placeOrder(input: PlaceOrderInput): Promise<OrderSummary> {
  if (IS_DEMO) return demoPlaceOrder(input)
  const { data, error } = await requireSupabase().rpc('place_order', {
    p_request_id: input.requestId,
    p_class_name: input.className,
    p_child_name: input.childName,
    p_pin: input.pin,
    p_items: input.items,
    p_privacy_consent: input.privacyConsent,
  })
  if (error) throw toAppError(error)
  return data as OrderSummary
}

function unwrap(data: unknown): OrderSummary {
  const d = data as OrderSummary & { error?: string }
  if (d?.error) throw new AppError(d.error)
  return d
}

export async function lookupOrder(orderNo: string, pin: string): Promise<OrderSummary> {
  if (IS_DEMO) throw new AppError('NOT_CONNECTED')
  const { data, error } = await requireSupabase().rpc('lookup_order', { p_order_no: orderNo, p_pin: pin })
  if (error) throw toAppError(error)
  return unwrap(data)
}

export async function cancelOrder(orderNo: string, pin: string): Promise<OrderSummary> {
  if (IS_DEMO) throw new AppError('NOT_CONNECTED')
  const { data, error } = await requireSupabase().rpc('cancel_order', { p_order_no: orderNo, p_pin: pin })
  if (error) throw toAppError(error)
  return unwrap(data)
}

export async function fetchPlayRecords(): Promise<PlayRecord[]> {
  if (IS_DEMO) return MOCK_PLAY_RECORDS
  const { data, error } = await requireSupabase()
    .from('play_records')
    .select(RECORD_COLUMNS)
    .eq('is_published', true)
    .order('record_date', { ascending: false })
    .order('sort_order')
  if (error) throw toAppError(error)
  return data as PlayRecord[]
}

// ---------------------------------------------------------------------
// 데모 주문: 실제 서버 규칙과 같은 검증을 흉내 내지만 어디에도 저장하지 않음
// ---------------------------------------------------------------------
const demoOrdered = new Map<string, number>() // childKey|productId -> qty

function demoPlaceOrder(input: PlaceOrderInput): OrderSummary {
  if (!input.privacyConsent) throw new AppError('CONSENT_REQUIRED')
  const name = input.childName.trim().replace(/\s+/g, ' ')
  if (!name || name.length > 20) throw new AppError('INVALID_NAME')
  if (!/^\d{4}$/.test(input.pin)) throw new AppError('INVALID_PIN')
  if (input.items.length === 0) throw new AppError('EMPTY_CART')
  const key = `${input.className}|${name.toLowerCase()}|${input.pin}`
  for (const it of input.items) {
    const p = demoProducts.find((x) => x.id === it.product_id)
    if (!p) throw new AppError('PRODUCT_UNAVAILABLE')
    if (remainingStock(p) < it.quantity) throw new AppError('OUT_OF_STOCK', p.name, String(remainingStock(p)))
    const prev = demoOrdered.get(`${key}|${p.id}`) ?? 0
    if (prev + it.quantity > p.max_per_child)
      throw new AppError('LIMIT_EXCEEDED', p.name, String(Math.max(p.max_per_child - prev, 0)))
  }
  const items = input.items.map((it) => {
    const p = demoProducts.find((x) => x.id === it.product_id)!
    p.sold_count += it.quantity
    demoOrdered.set(`${key}|${p.id}`, (demoOrdered.get(`${key}|${p.id}`) ?? 0) + it.quantity)
    return { product_id: p.id, product_name: p.name, unit_price: p.price, quantity: it.quantity }
  })
  return {
    order_no: 'DEMO-0000',
    class_name: input.className,
    child_name: name,
    status: 'received',
    created_at: new Date().toISOString(),
    cancelled_at: null,
    items,
    demo: true,
  }
}
