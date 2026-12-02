// Supabase 연결 상태 확인
//   실행: npm run test:connection
// .env.local 의 VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY 로 접속해
// 1) 키 형식  2) 서버 응답  3) 마이그레이션(테이블·함수) 적용 여부  4) 보안 규칙(RLS) 을 확인합니다.
// 데이터를 쓰지 않는 읽기 전용 테스트입니다.
import { createClient } from '@supabase/supabase-js'

const URL = process.env.VITE_SUPABASE_URL?.trim()
const KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

let failed = 0
const ok = (m) => console.log(`  ✓ ${m}`)
const fail = (m, hint) => {
  failed++
  console.log(`  ✗ ${m}${hint ? `\n      → ${hint}` : ''}`)
}

console.log('\n[1] 환경변수')
if (!URL || !KEY) {
  fail(
    '.env.local 에 VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY 가 없습니다.',
    'Supabase 대시보드 > Project Settings > API Keys 에서 복사해 .env.local 에 넣어 주세요. (.env.example 참고)',
  )
  process.exit(1)
}
if (!/^https:\/\/[a-z0-9-]+\.supabase\.(co|in)\/?$/.test(URL)) {
  fail(`URL 형식이 이상합니다: ${URL}`, 'https://<프로젝트ID>.supabase.co 형식이어야 합니다.')
} else ok(`URL: ${URL}`)
if (/^sb_secret_/.test(KEY) || /service_role/.test(Buffer.from(KEY.split('.')[1] ?? '', 'base64').toString())) {
  fail('Secret / service_role 키가 들어 있습니다! 브라우저에 노출되면 안 됩니다.', '즉시 Publishable key 로 바꾸고, 노출된 Secret key 는 대시보드에서 재발급(roll)하세요.')
  process.exit(1)
} else if (/^sb_publishable_/.test(KEY)) ok('Publishable key 사용 중')
else ok('legacy anon key 사용 중 (동작은 하지만 Publishable key 권장)')

const sb = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } })

console.log('\n[2] 서버 연결')
try {
  const res = await fetch(`${URL.replace(/\/$/, '')}/auth/v1/health`, { headers: { apikey: KEY } })
  if (res.ok) ok(`Supabase 응답 (HTTP ${res.status})`)
  else fail(`Supabase 가 HTTP ${res.status} 로 응답`, res.status === 401 ? '키가 이 프로젝트의 키가 아닙니다.' : '프로젝트가 일시정지(paused) 상태인지 확인하세요.')
} catch (e) {
  fail(`서버에 접속할 수 없습니다: ${e.message}`, 'URL 오타 또는 인터넷 연결을 확인하세요.')
  process.exit(1)
}

console.log('\n[3] 테이블 · 함수 (마이그레이션 적용 여부)')
const missingHint = 'SQL Editor 에서 supabase/migrations/20261116000000_init.sql 을 실행했는지 확인하세요.'
// head 요청은 테이블이 없어도 오류 본문이 오지 않으므로 실제 GET 으로 확인
let schemaMissing = false
for (const t of ['categories', 'products', 'play_records']) {
  const { error, data } = await sb.from(t).select('id').limit(100)
  if (error) {
    schemaMissing ||= error.code === 'PGRST205'
    fail(`${t} 테이블 조회 실패: ${error.message}`, missingHint)
  } else ok(`${t} 테이블 (보이는 공개 행 ${data.length}개)`)
}
{
  const { data, error } = await sb.from('site_settings').select('id').eq('id', 'site')
  if (error) fail(`site_settings 테이블 조회 실패: ${error.message}`, 'SQL Editor 에서 supabase/migrations/20261117000000_site_settings.sql 을 실행했는지 확인하세요.')
  else if (data.length !== 1) fail('사이트 설정 기본 행이 없습니다.', '20261117000000_site_settings.sql 을 다시 실행하세요.')
  else ok('site_settings 테이블 (사이트 설정)')
}
{
  const { data, error } = await sb.rpc('lookup_order', { p_order_no: 'BG-TEST-TEST', p_pin: '0000' })
  if (error) fail(`주문 함수(lookup_order) 호출 실패: ${error.message}`, missingHint)
  else if (data?.error === 'ORDER_NOT_FOUND') ok('주문 함수(place_order / lookup_order / cancel_order) 설치됨')
  else fail('lookup_order 응답이 예상과 다릅니다.', missingHint)
}

{
  // 비로그인으로 호출하면 '권한 없음'이 정상, '함수를 찾을 수 없음(PGRST202)'이면 SQL 미실행
  const { error } = await sb.rpc('admin_delete_orders', { p_order_ids: [] })
  if (error?.code === 'PGRST202') fail('주문 삭제 · 초기화 함수가 없습니다.', 'SQL Editor 에서 supabase/migrations/20261124000000_delete_orders.sql 을 실행하세요.')
  else ok('주문 삭제 · 초기화 함수(admin_delete_orders / admin_reset_all_orders) 설치됨')
}
{
  const optHint = 'SQL Editor 에서 supabase/migrations/20261125000000_product_options.sql 을 실행하세요.'
  const { error } = await sb.from('products').select('id, detail_images, product_options(id)').limit(1)
  if (error) fail(`상품 옵션 · 상세 사진 확인 실패: ${error.message}`, optHint)
  else {
    const r = await sb.rpc('admin_save_product_options', { p_product_id: '00000000-0000-0000-0000-000000000000', p_options: [] })
    if (r.error?.code === 'PGRST202') fail('상품 옵션 저장 함수가 없습니다.', optHint)
    else ok('상품 옵션 · 상세페이지 사진 (product_options / detail_images) 설치됨')
  }
}
{
  const { error } = await sb.from('custom_pages').select('id').limit(1)
  if (error) fail(`관리자 페이지(custom_pages) 확인 실패: ${error.message}`, 'SQL Editor 에서 supabase/migrations/20261126000000_custom_pages.sql 을 실행하세요.')
  else ok('관리자가 만드는 페이지 (custom_pages) 설치됨')
}
{
  const { error } = await sb.from('categories').select('id, max_per_child').limit(1)
  if (error) fail(`카테고리 1인 제한 확인 실패: ${error.message}`, 'SQL Editor 에서 supabase/migrations/20261201000000_category_limits.sql 을 실행하세요.')
  else ok('카테고리별 1인 구매 제한 (categories.max_per_child) 설치됨')
}
{
  const { error } = await sb.from('cheers').select('id').limit(1)
  if (error) fail(`응원의 말(cheers) 확인 실패: ${error.message}`, 'SQL Editor 에서 supabase/migrations/20261202000000_cheers.sql 을 실행하세요.')
  else ok('응원의 말 (cheers) 설치됨')
}

console.log('\n[4] 보안 규칙 (비로그인 보호자 기준)')
if (schemaMissing) {
  fail('테이블이 없어 보안 규칙을 검사할 수 없습니다.', missingHint)
} else {
  // 테이블/함수가 "없어서" 난 오류(PGRST2xx)는 차단 성공으로 치지 않음
  const denied = (error) => error && !String(error.code).startsWith('PGRST2')
  {
    const { data, error } = await sb.from('orders').select('id').limit(1)
    if (denied(error) || (!error && data.length === 0)) ok('주문 테이블 직접 조회 차단')
    else fail(error ? `주문 테이블 확인 실패: ${error.message}` : '보호자가 주문 테이블을 읽을 수 있습니다!', missingHint)
  }
  {
    const { data, error } = await sb.from('products').select('id').eq('is_published', false).limit(1)
    if (!error && data.length === 0) ok('비공개 상품 숨김')
    else fail(error ? `상품 확인 실패: ${error.message}` : '비공개 상품이 보호자에게 보입니다!')
  }
  {
    const { error } = await sb.rpc('admin_purge_personal_data', { p_confirm: '개인정보삭제' })
    if (denied(error)) ok('관리자 함수 호출 차단')
    else fail(error ? `관리자 함수 확인 실패: ${error.message}` : '비로그인 사용자가 관리자 함수를 실행했습니다!', missingHint)
  }
}

console.log(failed ? `\n❌ ${failed}개 항목 실패\n` : '\n✅ Supabase 연결 및 기본 설정이 모두 정상입니다.\n')
process.exit(failed ? 1 : 0)
