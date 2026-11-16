import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { IS_DEMO, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from './config'

export const supabase: SupabaseClient | null = IS_DEMO
  ? null
  : createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true },
    })

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new AppError('NOT_CONNECTED')
  return supabase
}

export class AppError extends Error {
  code: string
  detail?: string
  hint?: string
  constructor(code: string, detail?: string, hint?: string) {
    super(code)
    this.code = code
    this.detail = detail
    this.hint = hint
  }
}
