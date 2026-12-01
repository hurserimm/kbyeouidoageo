import { toAppError } from './errors'
import { requireSupabase } from './supabase'
import { normalizeProduct, type AdminOrder, type Category, type OrderStatus, type PlayRecord, type Product } from './types'

const ORDER_COLUMNS =
  'id, order_no, class_name, child_name, child_key, status, cancelled_at, cancelled_by, admin_memo, personal_data_purged_at, created_at, order_items(id, product_id, product_name, option_name, unit_price, quantity)'
const PRODUCT_COLUMNS =
  'id, category_id, name, description, price, stock_total, sold_count, max_per_child, images, detail_images, is_published, is_featured, sort_order, created_at, updated_at, product_options(id, name, stock_total, sold_count, sort_order)'
const RECORD_COLUMNS =
  'id, title, record_date, cover_image, images, child_quotes, play_process, teacher_support, teacher_evaluation, is_published, sort_order, created_at'

function check<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw toAppError(res.error)
  return res.data as T
}

/** 현재 로그인 사용자가 관리자인지 (UI 표시용 — 실제 권한은 DB RLS/함수에서 검증) */
export async function checkIsAdmin(): Promise<boolean> {
  const sb = requireSupabase()
  const { data } = await sb.auth.getUser()
  if (!data.user) return false
  const res = await sb.from('admin_profiles').select('user_id').eq('user_id', data.user.id).maybeSingle()
  return !res.error && !!res.data
}

// 상품 ---------------------------------------------------------------
export async function adminListProducts(): Promise<Product[]> {
  const rows = check(await requireSupabase().from('products').select(PRODUCT_COLUMNS).order('sort_order').order('created_at'))
  return (rows ?? []).map(normalizeProduct)
}

export async function adminGetProduct(id: string): Promise<Product | null> {
  const row = check(await requireSupabase().from('products').select(PRODUCT_COLUMNS).eq('id', id).maybeSingle())
  return row ? normalizeProduct(row) : null
}

export type ProductInput = Pick<
  Product,
  'category_id' | 'name' | 'description' | 'price' | 'stock_total' | 'max_per_child' | 'images' | 'detail_images' | 'is_published' | 'is_featured' | 'sort_order'
>

export async function adminSaveProduct(input: Partial<ProductInput>, id?: string): Promise<Product> {
  const sb = requireSupabase()
  const q = id ? sb.from('products').update(input).eq('id', id) : sb.from('products').insert(input)
  return normalizeProduct(check(await q.select(PRODUCT_COLUMNS).single()))
}

export interface OptionInput {
  id?: string
  name: string
  stock_total: number
}

/** 상품 옵션 전체 저장 (빠진 옵션은 삭제, 빈 목록이면 옵션 없는 상품) */
export async function adminSaveProductOptions(productId: string, options: OptionInput[]) {
  check(await requireSupabase().rpc('admin_save_product_options', { p_product_id: productId, p_options: options }))
}

export async function adminDeleteProduct(id: string) {
  check(await requireSupabase().from('products').delete().eq('id', id))
}

export type ProductQuickPatch = Partial<Pick<Product, 'is_published' | 'is_featured' | 'stock_total' | 'max_per_child'>>

/** 목록에서 바로 바꾸는 값 (공개 · 추천 · 재고 · 1인 제한) */
export async function adminPatchProduct(id: string, patch: ProductQuickPatch) {
  check(await requireSupabase().from('products').update(patch).eq('id', id))
}

/** 여러 상품의 1인 구매 제한을 한 번에 변경 */
export async function adminBulkSetLimit(ids: string[], maxPerChild: number) {
  if (ids.length === 0) return
  check(await requireSupabase().from('products').update({ max_per_child: maxPerChild }).in('id', ids))
}

// 카테고리 -------------------------------------------------------------
export async function adminCreateCategory(name: string, sort_order: number): Promise<Category> {
  return check(await requireSupabase().from('categories').insert({ name, sort_order }).select('id, name, sort_order, max_per_child').single())
}
export async function adminUpdateCategory(id: number, patch: Partial<Pick<Category, 'name' | 'sort_order' | 'max_per_child'>>) {
  check(await requireSupabase().from('categories').update(patch).eq('id', id))
}
export async function adminDeleteCategory(id: number) {
  check(await requireSupabase().from('categories').delete().eq('id', id))
}

// 주문 ----------------------------------------------------------------
export async function adminListOrders(): Promise<AdminOrder[]> {
  const sb = requireSupabase()
  const pageSize = 1000
  const all: AdminOrder[] = []
  for (let from = 0; ; from += pageSize) {
    const page = check(
      await sb
        .from('orders')
        .select(ORDER_COLUMNS)
        .order('created_at', { ascending: false })
        .range(from, from + pageSize - 1),
    ) as unknown as AdminOrder[]
    all.push(...page)
    if (page.length < pageSize) break
  }
  return all
}

export async function adminSetOrderStatus(orderId: string, status: OrderStatus) {
  check(await requireSupabase().rpc('admin_set_order_status', { p_order_id: orderId, p_status: status }))
}

export async function adminUpdateMemo(orderId: string, memo: string) {
  check(await requireSupabase().from('orders').update({ admin_memo: memo }).eq('id', orderId))
}

export async function adminPurgePersonalData(confirm: string): Promise<number> {
  return check(await requireSupabase().rpc('admin_purge_personal_data', { p_confirm: confirm })) as number
}

// 놀이기록 -------------------------------------------------------------
export async function adminListRecords(): Promise<PlayRecord[]> {
  return check(
    await requireSupabase().from('play_records').select(RECORD_COLUMNS).order('record_date', { ascending: false }).order('sort_order'),
  )
}
export async function adminGetRecord(id: string): Promise<PlayRecord | null> {
  return check(await requireSupabase().from('play_records').select(RECORD_COLUMNS).eq('id', id).maybeSingle())
}
export type RecordInput = Omit<PlayRecord, 'id' | 'created_at'>
export async function adminSaveRecord(input: RecordInput, id?: string): Promise<PlayRecord> {
  const sb = requireSupabase()
  const q = id ? sb.from('play_records').update(input).eq('id', id) : sb.from('play_records').insert(input)
  return check(await q.select(RECORD_COLUMNS).single())
}
export async function adminDeleteRecord(id: string) {
  check(await requireSupabase().from('play_records').delete().eq('id', id))
}

/** 고른 주문 완전 삭제 (재고 자동 복구) */
export async function adminDeleteOrders(orderIds: string[]): Promise<number> {
  if (orderIds.length === 0) return 0
  return check(await requireSupabase().rpc('admin_delete_orders', { p_order_ids: orderIds })) as number
}

/** 전체 주문 초기화 (모든 주문 삭제 + 재고 원상 복구) */
export async function adminResetAllOrders(confirm: string): Promise<number> {
  return check(await requireSupabase().rpc('admin_reset_all_orders', { p_confirm: confirm })) as number
}
