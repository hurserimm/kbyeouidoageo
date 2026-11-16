const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const SUPABASE_URL = url?.trim() ?? ''
export const SUPABASE_PUBLISHABLE_KEY = key?.trim() ?? ''

/** Supabase 연결 정보가 없으면 데모 모드 (주문이 저장되지 않음) */
export const IS_DEMO = !SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY

if (!IS_DEMO && /service_role|sb_secret_/i.test(SUPABASE_PUBLISHABLE_KEY)) {
  // 실수로 비밀 키를 넣은 경우 앱이 동작하지 않도록 즉시 중단
  throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY 에 Secret/Service Role 키를 넣으면 안 됩니다. Publishable 키를 사용하세요.')
}

export const EVENT = {
  name: '보고사고전시회',
  dates: '2026년 12월 3일(목) ~ 4일(금)',
  hosts: '아거반 · 라무반',
  /** 개인정보 보관 기간 안내 문구 */
  retention: '행사 종료 후 2주 이내 (2026년 12월 18일까지)',
}

export const PLAY_RECORDS_PATH = '/agb-play-records'
