import { IS_DEMO } from './config'
import { toAppError } from './errors'
import { AppError, requireSupabase } from './supabase'

/** 보호자가 주문할 때 남기는 응원의 말 (닉네임) */
export interface Cheer {
  id: string
  nickname: string
  message: string
  is_published: boolean
  created_at: string
}

export const CHEER_NICK_MAX = 20
export const CHEER_MSG_MAX = 300

const COLUMNS = 'id, nickname, message, is_published, created_at'

// 데모 모드: 화면 확인용으로 메모리에만 보관
const demoCheers: Cheer[] = []

/** 방금 한 주문의 주문번호 + 확인번호로 응원 남기기 */
export async function addCheer(orderNo: string, pin: string, nickname: string, message: string) {
  if (IS_DEMO) {
    demoCheers.unshift({ id: String(Date.now()), nickname: nickname.trim(), message: message.trim(), is_published: true, created_at: new Date().toISOString() })
    return
  }
  const { data, error } = await requireSupabase().rpc('add_cheer', { p_order_no: orderNo, p_pin: pin, p_nickname: nickname, p_message: message })
  if (error) throw toAppError(error)
  const d = data as { error?: string }
  if (d?.error) throw new AppError(d.error)
}

/** 보호자 화면: 공개된 응원 (최신순) */
export async function fetchCheers(limit = 200): Promise<Cheer[]> {
  if (IS_DEMO) return demoCheers.slice(0, limit)
  const { data, error } = await requireSupabase()
    .from('cheers')
    .select(COLUMNS)
    .eq('is_published', true)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw toAppError(error)
  return data as Cheer[]
}

export async function adminListCheers(): Promise<Cheer[]> {
  const { data, error } = await requireSupabase().from('cheers').select(COLUMNS).order('created_at', { ascending: false })
  if (error) throw toAppError(error)
  return data as Cheer[]
}

export async function adminSetCheersPublished(ids: string[], published: boolean) {
  if (ids.length === 0) return
  const { error } = await requireSupabase().from('cheers').update({ is_published: published }).in('id', ids)
  if (error) throw toAppError(error)
}

export async function adminDeleteCheer(id: string) {
  const { error } = await requireSupabase().from('cheers').delete().eq('id', id)
  if (error) throw toAppError(error)
}
