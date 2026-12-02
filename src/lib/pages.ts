import { IS_DEMO } from './config'
import { toAppError } from './errors'
import { requireSupabase } from './supabase'

// ---------------------------------------------------------------------
// 링크 (메뉴 · 버튼이 가는 곳)
// ---------------------------------------------------------------------
export interface LinkItem {
  label: string
  /** '/market' 같은 사이트 안 주소, 또는 'https://...' 다른 사이트 */
  to: string
}
export type ButtonStyle = 'primary' | 'ghost' | 'sun'
export interface ButtonItem extends LinkItem {
  style: ButtonStyle
}

/** 링크로 고를 수 있는 기본 화면 */
export const BUILTIN_TARGETS: { to: string; label: string }[] = [
  { to: '/', label: '홈' },
  { to: '/market', label: 'MARKET (상품 목록)' },
  { to: '/about', label: 'ABOUT (전시회 소개)' },
  { to: '/cart', label: '장바구니' },
  { to: '/order/lookup', label: '주문 조회 · 취소' },
  { to: '/cheers', label: '응원의 말 게시판' },
  { to: '/privacy', label: '개인정보 수집·이용 안내' },
]

export const isExternal = (to: string) => /^https?:\/\//i.test(to.trim())
/** 저장해도 되는 주소인지: 사이트 안 주소(/...) 또는 https://... (관리자 입력 검사용) */
export const isValidLinkTarget = (to: string) => /^(\/(?!\/)|https?:\/\/.+)/i.test((to ?? '').trim())

/** 안전한 주소만 허용 (javascript: 등 차단) */
export const safeTo = (to: string) => {
  const t = (to ?? '').trim()
  if (isExternal(t)) return t
  if (t.startsWith('/') && !t.startsWith('//')) return t
  return '/'
}

// ---------------------------------------------------------------------
// 관리자가 만드는 페이지
// ---------------------------------------------------------------------
export type PageBlock =
  | { type: 'heading'; text: string }
  | { type: 'text'; text: string }
  | { type: 'image'; image: string | null; caption: string }
  | { type: 'button'; label: string; to: string; style: ButtonStyle }

export const BLOCK_LABEL: Record<PageBlock['type'], string> = {
  heading: '제목',
  text: '글',
  image: '사진',
  button: '버튼',
}

export interface CustomPage {
  id: string
  slug: string
  title: string
  blocks: PageBlock[]
  is_published: boolean
  sort_order: number
}

export type PageInput = Omit<CustomPage, 'id'>
export const pagePath = (slug: string) => `/p/${slug}`
export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

const COLUMNS = 'id, slug, title, blocks, is_published, sort_order'

const normalize = (raw: unknown): CustomPage => {
  const r = raw as CustomPage
  return { ...r, blocks: Array.isArray(r.blocks) ? r.blocks : [] }
}

/** 보호자용: 공개된 페이지 하나 */
export async function fetchPage(slug: string): Promise<CustomPage | null> {
  if (IS_DEMO || !SLUG_RE.test(slug)) return null
  const { data, error } = await requireSupabase().from('custom_pages').select(COLUMNS).eq('slug', slug).eq('is_published', true).maybeSingle()
  if (error) throw toAppError(error)
  return data ? normalize(data) : null
}

export async function adminListPages(): Promise<CustomPage[]> {
  const { data, error } = await requireSupabase().from('custom_pages').select(COLUMNS).order('sort_order').order('created_at')
  if (error) throw toAppError(error)
  return (data ?? []).map(normalize)
}

export async function adminGetPage(id: string): Promise<CustomPage | null> {
  const { data, error } = await requireSupabase().from('custom_pages').select(COLUMNS).eq('id', id).maybeSingle()
  if (error) throw toAppError(error)
  return data ? normalize(data) : null
}

export async function adminSavePage(input: Partial<PageInput>, id?: string): Promise<CustomPage> {
  const sb = requireSupabase()
  const q = id ? sb.from('custom_pages').update(input).eq('id', id) : sb.from('custom_pages').insert(input)
  const { data, error } = await q.select(COLUMNS).single()
  if (error) {
    if (error.code === '23505' || /duplicate|unique/i.test(error.message)) throw toAppError({ message: 'DUPLICATE_SLUG' })
    if (/check constraint/i.test(error.message)) throw toAppError({ message: 'INVALID_SLUG' })
    throw toAppError(error)
  }
  return normalize(data)
}

export async function adminDeletePage(id: string) {
  const { error } = await requireSupabase().from('custom_pages').delete().eq('id', id)
  if (error) throw toAppError(error)
}

/** 페이지 블록에 쓰인 사진 경로 */
export const pageImages = (blocks: PageBlock[]) =>
  blocks.flatMap((b) => (b.type === 'image' && b.image ? [b.image] : []))
