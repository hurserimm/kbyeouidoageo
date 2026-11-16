// 실제 Supabase 프로젝트 대상 통합 테스트
//   필요: .env.local 에 VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY,
//         TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD (관리자로 등록된 교사 계정)
//   실행: npm run test:live
// 테스트용 상품 '[TEST] 동시주문 테스트'를 만들고 주문을 넣습니다.
// 끝나면 테스트 데이터를 지우는 SQL을 출력합니다. (행사 전에만 실행하세요)
import { createClient } from '@supabase/supabase-js'
import assert from 'node:assert/strict'

const URL = process.env.VITE_SUPABASE_URL
const KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
const EMAIL = process.env.TEST_ADMIN_EMAIL
const PASSWORD = process.env.TEST_ADMIN_PASSWORD
if (!URL || !KEY || !EMAIL || !PASSWORD) {
  console.error('.env.local 에 VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD 가 필요합니다.')
  process.exit(1)
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } }
const anon = createClient(URL, KEY, opts)
const admin = createClient(URL, KEY, opts)

let passed = 0
async function test(name, fn) {
  try {
    await fn()
    passed++
    console.log(`  ✓ ${name}`)
  } catch (e) {
    console.error(`  ✗ ${name}\n`, e)
    process.exitCode = 1
  }
}

const order = (product_id, quantity, o = {}) =>
  anon.rpc('place_order', {
    p_request_id: o.request_id ?? crypto.randomUUID(),
    p_class_name: o.class_name ?? '아거반',
    p_child_name: o.child_name ?? '테스트유아',
    p_pin: o.pin ?? '0000',
    p_items: [{ product_id, quantity }],
    p_privacy_consent: true,
  })

const { error: loginErr } = await admin.auth.signInWithPassword({ email: EMAIL, password: PASSWORD })
if (loginErr) throw loginErr

const { data: product, error: pErr } = await admin
  .from('products')
  .insert({ name: `[TEST] 동시주문 테스트 ${Date.now()}`, stock_total: 5, max_per_child: 2, is_published: true })
  .select('id, name')
  .single()
if (pErr) throw pErr
const stock = async () =>
  (await admin.from('products').select('stock_total, sold_count').eq('id', product.id).single()).data

console.log(`테스트 상품: ${product.name}\n`)

await test('주문 저장 → 새 클라이언트(새로고침)로 조회해도 유지', async () => {
  const { data, error } = await order(product.id, 1, { child_name: '유지확인', pin: '1111' })
  assert.ifError(error)
  const fresh = createClient(URL, KEY, opts)
  const { data: found } = await fresh.rpc('lookup_order', { p_order_no: data.order_no, p_pin: '1111' })
  assert.equal(found.order_no, data.order_no)
  assert.equal((await stock()).sold_count, 1)
})

await test('동시 주문 20건 (재고 남은 4개) → 정확히 4건만 성공, 재고 초과 없음', async () => {
  const results = await Promise.all(
    Array.from({ length: 20 }, (_, i) => order(product.id, 1, { child_name: `동시${i}`, pin: String(1000 + i) })),
  )
  const ok = results.filter((r) => !r.error).length
  const soldOut = results.filter((r) => r.error?.message === 'OUT_OF_STOCK').length
  assert.equal(ok, 4, `성공 ${ok}건`)
  assert.equal(soldOut, 16)
  const s = await stock()
  assert.equal(s.sold_count, 5)
  assert.ok(s.sold_count <= s.stock_total)
})

await test('같은 요청 동시 5회 전송 → 주문 1건만 생성', async () => {
  await admin.from('products').update({ stock_total: 20 }).eq('id', product.id)
  const before = (await stock()).sold_count
  const request_id = crypto.randomUUID()
  const rs = await Promise.all(Array.from({ length: 5 }, () => order(product.id, 1, { request_id, child_name: '중복', pin: '2222' })))
  const nos = new Set(rs.filter((r) => !r.error).map((r) => r.data.order_no))
  assert.equal(nos.size, 1)
  assert.equal((await stock()).sold_count, before + 1)
})

await test('동일 유아 구매 제한 (기존 주문 합산)', async () => {
  const a = await order(product.id, 2, { child_name: '제한', pin: '3333' })
  assert.ifError(a.error)
  const b = await order(product.id, 1, { child_name: '제한', pin: '3333' })
  assert.equal(b.error?.message, 'LIMIT_EXCEEDED')
})

await test('동일 유아 동시 주문으로도 제한 우회 불가', async () => {
  const rs = await Promise.all(Array.from({ length: 6 }, () => order(product.id, 1, { child_name: '동시제한', pin: '4444' })))
  assert.equal(rs.filter((r) => !r.error).length, 2)
})

await test('보호자 취소 시 재고 복구', async () => {
  const { data } = await order(product.id, 1, { child_name: '취소', pin: '5555' })
  const before = (await stock()).sold_count
  const { data: c } = await anon.rpc('cancel_order', { p_order_no: data.order_no, p_pin: '5555' })
  assert.equal(c.status, 'cancelled')
  assert.equal((await stock()).sold_count, before - 1)
})

await test('타인의 주문 정보 접근 차단', async () => {
  const { data } = await order(product.id, 1, { child_name: '비밀', pin: '6666' })
  const wrong = await anon.rpc('lookup_order', { p_order_no: data.order_no, p_pin: '0000' })
  assert.equal(wrong.data.error, 'ORDER_NOT_FOUND')
  const wrongCancel = await anon.rpc('cancel_order', { p_order_no: data.order_no, p_pin: '0000' })
  assert.equal(wrongCancel.data.error, 'ORDER_NOT_FOUND')
  const direct = await anon.from('orders').select('child_name')
  assert.ok(direct.error || direct.data.length === 0, '보호자가 주문 테이블을 읽을 수 있음!')
  const items = await anon.from('order_items').select('*')
  assert.ok(items.error || items.data.length === 0)
})

await test('관리자 권한 검증 (비로그인은 관리자 함수/수정 불가)', async () => {
  const r = await anon.rpc('admin_set_order_status', { p_order_id: crypto.randomUUID(), p_status: 'cancelled' })
  assert.ok(r.error)
  const u = await anon.from('products').update({ stock_total: 999 }).eq('id', product.id).select()
  assert.ok(u.error || u.data.length === 0)
  const p = await anon.rpc('admin_purge_personal_data', { p_confirm: '개인정보삭제' })
  assert.ok(p.error)
  const s = await admin.from('orders').select('id').limit(1)
  assert.ifError(s.error)
})

await test('관리자는 pin_hash 를 읽을 수 없음', async () => {
  const r = await admin.from('orders').select('pin_hash').limit(1)
  assert.ok(r.error)
})

await admin.from('products').update({ is_published: false }).eq('id', product.id)
console.log(`\n${passed}개 통과${process.exitCode ? ' (실패 있음)' : ''}`)
console.log(`
테스트 데이터 정리 (Supabase SQL Editor 에서 실행):
  delete from public.orders where id in (
    select order_id from public.order_items where product_id = '${product.id}');
  delete from public.products where id = '${product.id}';
`)
