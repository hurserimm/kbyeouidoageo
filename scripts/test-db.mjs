// 로컬 DB 로직 테스트 (Supabase 없이 실행)
// PGlite(브라우저/Node용 Postgres)에 Supabase의 auth/storage 스키마를 흉내 낸 뒤
// 마이그레이션을 적용하고 주문·재고·권한 규칙을 검증합니다.
//   실행: npm run test:db
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const db = new PGlite({ extensions: { pgcrypto } })

const SUPABASE_STUB = `
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public to anon, authenticated;
  -- Supabase 기본 권한 흉내 (마이그레이션이 이를 회수하는지 검증)
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;

  create schema extensions;
  grant usage on schema extensions to anon, authenticated;

  create schema auth;
  grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant execute on function auth.uid() to anon, authenticated;

  create schema storage;
  grant usage on schema storage to anon, authenticated;
  create table storage.buckets (id text primary key, name text, public boolean,
                                file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(),
                                bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to anon, authenticated;
`

let passed = 0
async function test(name, fn) {
  try {
    await fn()
    passed++
    console.log(`  ✓ ${name}`)
  } catch (e) {
    console.error(`  ✗ ${name}`)
    throw e
  }
}

const ADMIN = '11111111-1111-1111-1111-111111111111'
const TEACHER_NOT_ADMIN = '22222222-2222-2222-2222-222222222222'

async function as(role, sub, sql, params) {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${sub ?? ''}', false);`)
  try {
    return await db.query(sql, params)
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`)
  }
}
const anon = (sql, params) => as('anon', null, sql, params)
const admin = (sql, params) => as('authenticated', ADMIN, sql, params)
const teacher = (sql, params) => as('authenticated', TEACHER_NOT_ADMIN, sql, params)

async function rejects(promise, pattern) {
  try {
    await promise
  } catch (e) {
    assert.match(String(e.message), pattern)
    return e
  }
  assert.fail(`expected error ${pattern}`)
}

const uuid = () => crypto.randomUUID()
const order = (product_id, quantity, opts = {}) =>
  anon(`select public.place_order($1, $2, $3, $4, $5::jsonb, $6) as r`, [
    opts.request_id ?? uuid(),
    opts.class_name ?? '아거반',
    opts.child_name ?? '김하늘',
    opts.pin ?? '1234',
    JSON.stringify(Array.isArray(product_id) ? product_id : [{ product_id, quantity }]),
    opts.consent ?? true,
  ]).then((r) => r.rows[0].r)

async function product(name) {
  const r = await db.query(`select * from public.products where name = $1`, [name])
  return r.rows[0]
}

console.log('마이그레이션 적용')
await db.exec(SUPABASE_STUB)
for (const f of readdirSync(join(root, 'supabase/migrations')).sort()) {
  await db.exec(readFileSync(join(root, 'supabase/migrations', f), 'utf8'))
}
await db.exec(readFileSync(join(root, 'supabase/seed.sql'), 'utf8'))
await db.exec(`
  insert into auth.users values ('${ADMIN}'), ('${TEACHER_NOT_ADMIN}');
  insert into public.admin_profiles (user_id, display_name) values ('${ADMIN}', '테스트 교사');
  update public.products set stock_total = 3, max_per_child = 2 where name = '반짝 스티커';
  update public.products set stock_total = 1, max_per_child = 1 where name = '솔방울 친구';
  insert into public.products (name, is_published, stock_total) values ('비공개 상품', false, 10);
`)

const sticker = await product('반짝 스티커')
const pine = await product('솔방울 친구')
const postcard = await product('우리 반 그림 엽서 세트')
const hidden = await product('비공개 상품')

console.log('\n[공개 조회 / 권한]')
await test('보호자는 공개 상품만 조회', async () => {
  const r = await anon(`select name from public.products`)
  assert.ok(r.rows.length >= 6)
  assert.ok(!r.rows.some((x) => x.name === '비공개 상품'))
})
await test('보호자는 주문/주문상품 테이블 조회 불가', async () => {
  await rejects(anon(`select * from public.orders`), /permission denied/)
  await rejects(anon(`select * from public.order_items`), /permission denied/)
})
await test('보호자는 상품 수정 불가', async () => {
  await rejects(anon(`update public.products set stock_total = 999`), /permission denied/)
})
await test('보호자는 내부 함수 / 관리자 함수 호출 불가', async () => {
  await rejects(anon(`select public._release_stock($1)`, [uuid()]), /permission denied/)
  await rejects(anon(`select public.admin_set_order_status($1, 'cancelled')`, [uuid()]), /permission denied/)
  await rejects(anon(`select public.admin_purge_personal_data('개인정보삭제')`), /permission denied/)
})
await test('관리자도 sold_count 직접 수정 불가', async () => {
  await rejects(admin(`update public.products set sold_count = 0`), /permission denied/)
})
await test('관리자가 아닌 로그인 사용자는 주문 조회 0건 / 상품 수정 0건', async () => {
  const r = await teacher(`select id from public.orders`)
  assert.equal(r.rows.length, 0)
  const u = await teacher(`update public.products set stock_total = 999 returning id`)
  assert.equal(u.rows.length, 0)
  await rejects(teacher(`select public.admin_set_order_status($1, 'cancelled')`, [uuid()]), /FORBIDDEN/)
})

console.log('\n[주문 생성]')
let firstOrder
const reqId = uuid()
await test('주문 저장 및 재고 차감', async () => {
  firstOrder = await order(sticker.id, 2, { request_id: reqId })
  assert.match(firstOrder.order_no, /^BG-[A-Z2-9]{4}-[A-Z2-9]{4}$/)
  assert.equal(firstOrder.items[0].quantity, 2)
  assert.equal((await product('반짝 스티커')).sold_count, 2)
})
await test('같은 요청 재전송 시 중복 처리 안 됨', async () => {
  const again = await order(sticker.id, 2, { request_id: reqId })
  assert.equal(again.order_no, firstOrder.order_no)
  assert.equal(again.duplicate, true)
  assert.equal((await product('반짝 스티커')).sold_count, 2)
  const cnt = await db.query(`select count(*)::int c from public.orders`)
  assert.equal(cnt.rows[0].c, 1)
})
await test('동일 유아 구매 제한 (기존 주문 합산)', async () => {
  await rejects(order(sticker.id, 1), /LIMIT_EXCEEDED/)
})
await test('이름 앞뒤/연속 공백, 대소문자 정규화 후에도 같은 유아로 인식', async () => {
  await rejects(order(sticker.id, 1, { child_name: '  김하늘 ' }), /LIMIT_EXCEEDED/)
})
await test('동명이인(확인번호가 다름)은 별도 유아로 구분', async () => {
  const r = await order(sticker.id, 1, { pin: '9999' })
  assert.ok(r.order_no)
  assert.equal((await product('반짝 스티커')).sold_count, 3)
})
await test('재고 초과 주문 거부 + 자동 품절', async () => {
  const e = await rejects(order(sticker.id, 1, { child_name: '이바다' }), /OUT_OF_STOCK/)
  assert.equal(e.detail, '반짝 스티커')
  const p = await product('반짝 스티커')
  assert.equal(p.stock_total - p.sold_count, 0)
})
await test('여러 상품 중 하나라도 실패하면 주문 전체 롤백', async () => {
  const before = (await product('우리 반 그림 엽서 세트')).sold_count
  const ordersBefore = (await db.query(`select count(*)::int c from public.orders`)).rows[0].c
  await rejects(
    order([
      { product_id: postcard.id, quantity: 1 },
      { product_id: sticker.id, quantity: 1 },
    ], { child_name: '박구름' }),
    /OUT_OF_STOCK/,
  )
  assert.equal((await product('우리 반 그림 엽서 세트')).sold_count, before)
  const ordersAfter = (await db.query(`select count(*)::int c from public.orders`)).rows[0].c
  assert.equal(ordersAfter, ordersBefore)
})
await test('비공개 상품 주문 불가', async () => {
  await rejects(order(hidden.id, 1, { child_name: '최별' }), /PRODUCT_UNAVAILABLE/)
})
await test('입력 검증 (동의, 학급, 확인번호, 수량)', async () => {
  await rejects(order(postcard.id, 1, { consent: false }), /CONSENT_REQUIRED/)
  await rejects(order(postcard.id, 1, { class_name: '없는반' }), /INVALID_CLASS/)
  await rejects(order(postcard.id, 1, { pin: '12a4' }), /INVALID_PIN/)
  await rejects(order(postcard.id, 0), /INVALID_QUANTITY/)
  await rejects(order(postcard.id, 1, { child_name: '   ' }), /INVALID_NAME/)
  await rejects(order([]), /EMPTY_CART/)
})

console.log('\n[조회 / 취소]')
await test('주문번호 + 확인번호로만 조회 가능', async () => {
  const ok = await anon(`select public.lookup_order($1, $2) r`, [firstOrder.order_no.toLowerCase(), '1234'])
  assert.equal(ok.rows[0].r.order_no, firstOrder.order_no)
  const bad = await anon(`select public.lookup_order($1, $2) r`, [firstOrder.order_no, '0000'])
  assert.equal(bad.rows[0].r.error, 'ORDER_NOT_FOUND')
  const none = await anon(`select public.lookup_order($1, $2) r`, ['BG-XXXX-XXXX', '1234'])
  assert.equal(none.rows[0].r.error, 'ORDER_NOT_FOUND')
})
await test('보호자 취소 시 재고 복구', async () => {
  const r = await anon(`select public.cancel_order($1, $2) r`, [firstOrder.order_no, '1234'])
  assert.equal(r.rows[0].r.status, 'cancelled')
  assert.equal((await product('반짝 스티커')).sold_count, 1)
})
await test('이미 취소된 주문은 다시 취소 불가 (재고 이중 복구 방지)', async () => {
  const r = await anon(`select public.cancel_order($1, $2) r`, [firstOrder.order_no, '1234'])
  assert.equal(r.rows[0].r.error, 'CANNOT_CANCEL')
  assert.equal((await product('반짝 스티커')).sold_count, 1)
})
await test('취소 후 같은 유아가 다시 주문 가능 (취소분은 제한에서 제외)', async () => {
  const r = await order(sticker.id, 2)
  assert.ok(r.order_no)
})
await test('확인번호 10회 틀리면 조회 잠금', async () => {
  const o = await order(postcard.id, 1, { child_name: '정해님', pin: '5555' })
  for (let i = 0; i < 10; i++) {
    await anon(`select public.lookup_order($1, $2) r`, [o.order_no, '0000'])
  }
  await rejects(anon(`select public.lookup_order($1, $2) r`, [o.order_no, '5555']), /LOOKUP_LOCKED/)
})

console.log('\n[관리자]')
await test('관리자는 전체 주문 조회 가능, pin_hash 는 조회 불가', async () => {
  const r = await admin(`select order_no, child_name, class_name from public.orders`)
  assert.ok(r.rows.length >= 3)
  await rejects(admin(`select pin_hash from public.orders`), /permission denied/)
})
let pineOrder
await test('관리자 취소 → 재고 복구, 취소 해제 → 재고 재차감', async () => {
  pineOrder = await order(pine.id, 1, { child_name: '한솔' })
  assert.equal((await product('솔방울 친구')).sold_count, 1)
  const id = (await db.query(`select id from public.orders where order_no = $1`, [pineOrder.order_no])).rows[0].id
  await admin(`select public.admin_set_order_status($1, 'cancelled')`, [id])
  assert.equal((await product('솔방울 친구')).sold_count, 0)
  await admin(`select public.admin_set_order_status($1, 'ready')`, [id])
  assert.equal((await product('솔방울 친구')).sold_count, 1)
  await admin(`select public.admin_set_order_status($1, 'completed')`, [id])
  assert.equal((await product('솔방울 친구')).sold_count, 1)
})
await test('수령완료 주문은 보호자가 취소 불가', async () => {
  const r = await anon(`select public.cancel_order($1, '1234') r`, [pineOrder.order_no])
  assert.equal(r.rows[0].r.error, 'CANNOT_CANCEL')
})
await test('판매량보다 적게 재고를 줄일 수 없음', async () => {
  await rejects(admin(`update public.products set stock_total = 0 where id = $1`, [pine.id]), /products_not_oversold/)
})
await test('주문이 있는 상품은 삭제 불가 (비공개 처리 유도)', async () => {
  await rejects(admin(`delete from public.products where id = $1`, [pine.id]), /foreign key/)
})
await test('개인정보 일괄 삭제 (확인 문구 필요, 집계는 유지)', async () => {
  await rejects(admin(`select public.admin_purge_personal_data('삭제')`), /CONFIRM_REQUIRED/)
  const before = (await db.query(`select sum(quantity)::int s from public.order_items`)).rows[0].s
  const r = await admin(`select public.admin_purge_personal_data('개인정보삭제') n`)
  assert.ok(r.rows[0].n >= 3)
  const left = await db.query(`select count(*)::int c from public.orders where child_name is not null or pin_hash is not null`)
  assert.equal(left.rows[0].c, 0)
  assert.equal((await db.query(`select sum(quantity)::int s from public.order_items`)).rows[0].s, before)
  const lk = await anon(`select public.lookup_order($1, '1234') r`, [firstOrder.order_no])
  assert.equal(lk.rows[0].r.error, 'ORDER_NOT_FOUND')
})

console.log('\n[놀이기록 / 사진 보호]')
await test('공개 기록만 보이고, 비공개 기록 사진은 접근 불가', async () => {
  await admin(`insert into public.play_records (title, cover_image, images, is_published)
               values ('공개 기록', 'pub/a.jpg', '{pub/b.jpg}', true),
                      ('비공개 기록', 'priv/a.jpg', '{priv/b.jpg}', false)`)
  await db.exec(`insert into storage.objects (bucket_id, name) values
    ('play-records', 'pub/a.jpg'), ('play-records', 'pub/b.jpg'),
    ('play-records', 'priv/a.jpg'), ('play-records', 'priv/b.jpg')`)
  const recs = await anon(`select title from public.play_records`)
  assert.deepEqual(recs.rows.map((r) => r.title), ['공개 기록'])
  const objs = await anon(`select name from storage.objects order by name`)
  assert.deepEqual(objs.rows.map((r) => r.name), ['pub/a.jpg', 'pub/b.jpg'])
  const adminObjs = await admin(`select name from storage.objects`)
  assert.equal(adminObjs.rows.length, 4)
})
await test('보호자/일반 로그인 사용자는 놀이기록 작성 불가', async () => {
  await rejects(anon(`insert into public.play_records (title) values ('x')`), /permission denied/)
  await rejects(teacher(`insert into public.play_records (title) values ('x')`), /row-level security/)
  await rejects(anon(`insert into storage.objects (bucket_id, name) values ('play-records', 'x.jpg')`), /row-level security/)
})

console.log('\n[사이트 설정]')
await test('누구나 사이트 설정을 읽을 수 있음', async () => {
  const r = await anon(`select data from public.site_settings where id = 'site'`)
  assert.equal(r.rows.length, 1)
})
await test('보호자 / 관리자 아닌 교사는 사이트 설정 수정 불가', async () => {
  await rejects(anon(`update public.site_settings set data = '{"eventName":"해킹"}'`), /permission denied/)
  const t = await teacher(`update public.site_settings set data = '{"eventName":"해킹"}' returning id`)
  assert.equal(t.rows.length, 0)
  await rejects(anon(`insert into public.site_settings (id) values ('x')`), /permission denied/)
})
await test('관리자는 사이트 설정 수정 가능, 두 번째 행은 만들 수 없음', async () => {
  const r = await admin(`update public.site_settings set data = '{"eventName":"새 이름"}' where id = 'site' returning data`)
  assert.equal(r.rows[0].data.eventName, '새 이름')
  await rejects(db.query(`insert into public.site_settings (id) values ('other')`), /check constraint/)
})
await test('사이트 이미지는 관리자만 올릴 수 있음', async () => {
  await rejects(anon(`insert into storage.objects (bucket_id, name) values ('site-assets', 'site/x.png')`), /row-level security/)
  await rejects(teacher(`insert into storage.objects (bucket_id, name) values ('site-assets', 'site/x.png')`), /row-level security/)
  const r = await admin(`insert into storage.objects (bucket_id, name) values ('site-assets', 'site/logo.png') returning name`)
  assert.equal(r.rows.length, 1)
})

console.log('\n[주문 삭제 / 초기화]')
await db.exec(`insert into public.products (name, is_published, stock_total, max_per_child) values ('삭제테스트', true, 5, 5)`)
const delP = await product('삭제테스트')
await test('보호자 / 관리자 아닌 교사는 주문 삭제 · 초기화 불가', async () => {
  await rejects(anon(`select public.admin_delete_orders(array[$1]::uuid[])`, [uuid()]), /permission denied/)
  await rejects(anon(`select public.admin_reset_all_orders('주문초기화')`), /permission denied/)
  await rejects(teacher(`select public.admin_delete_orders(array[$1]::uuid[])`, [uuid()]), /FORBIDDEN/)
  await rejects(teacher(`select public.admin_reset_all_orders('주문초기화')`), /FORBIDDEN/)
})
await test('고른 주문 삭제 → 목록에서 사라지고 재고 복구 (취소된 주문은 이중 복구 안 됨)', async () => {
  const o1 = await order(delP.id, 2, { child_name: '삭제1', pin: '1111' })
  const o2 = await order(delP.id, 1, { child_name: '삭제2', pin: '2222' })
  const o3 = await order(delP.id, 1, { child_name: '남김', pin: '3333' })
  const ids = async (no) => (await db.query(`select id from public.orders where order_no = $1`, [no])).rows[0].id
  const [id1, id2] = [await ids(o1.order_no), await ids(o2.order_no)]
  await admin(`select public.admin_set_order_status($1, 'cancelled')`, [id2])
  assert.equal((await product('삭제테스트')).sold_count, 3)
  const r = await admin(`select public.admin_delete_orders($1::uuid[]) n`, [[id1, id2]])
  assert.equal(r.rows[0].n, 2)
  assert.equal((await product('삭제테스트')).sold_count, 1) // o3 만 남음
  const left = await db.query(`select order_no from public.orders where order_no = any($1)`, [[o1.order_no, o2.order_no, o3.order_no]])
  assert.deepEqual(left.rows.map((x) => x.order_no), [o3.order_no])
  const items = await db.query(`select count(*)::int c from public.order_items where order_id = any($1::uuid[])`, [[id1, id2]])
  assert.equal(items.rows[0].c, 0)
})
await test('전체 주문 초기화 → 주문 0건, 모든 상품 재고 원상 복구 (확인 문구 필요)', async () => {
  await rejects(admin(`select public.admin_reset_all_orders('초기화')`), /CONFIRM_REQUIRED/)
  assert.ok((await db.query(`select count(*)::int c from public.orders`)).rows[0].c > 0)
  const r = await admin(`select public.admin_reset_all_orders('주문초기화') n`)
  assert.ok(r.rows[0].n > 0)
  assert.equal((await db.query(`select count(*)::int c from public.orders`)).rows[0].c, 0)
  assert.equal((await db.query(`select count(*)::int c from public.order_items`)).rows[0].c, 0)
  assert.equal((await db.query(`select coalesce(sum(sold_count),0)::int s from public.products`)).rows[0].s, 0)
  // 초기화 후에도 정상 주문 가능
  const o = await order(delP.id, 1, { child_name: '새주문', pin: '4444' })
  assert.ok(o.order_no)
  assert.equal((await product('삭제테스트')).sold_count, 1)
})

console.log('\n[상품 옵션]')
await db.exec(`insert into public.products (name, is_published, stock_total, max_per_child) values ('옵션키링', true, 0, 3)`)
const keyring = await product('옵션키링')
const opts = async () => (await db.query(`select * from public.product_options where product_id = $1 order by sort_order`, [keyring.id])).rows
const saveOpts = (list) => admin(`select public.admin_save_product_options($1, $2::jsonb)`, [keyring.id, JSON.stringify(list)])
const orderLines = (lines, opts2) => order(lines, 0, opts2)
await test('보호자 / 관리자 아닌 교사는 옵션 변경 불가', async () => {
  await rejects(anon(`select public.admin_save_product_options($1, '[]')`, [keyring.id]), /permission denied/)
  await rejects(teacher(`select public.admin_save_product_options($1, '[]')`, [keyring.id]), /FORBIDDEN/)
  await rejects(admin(`insert into public.product_options (product_id, name) values ($1, 'x')`, [keyring.id]), /permission denied/)
})
await test('관리자 옵션 저장 → 상품 총 재고 = 옵션 재고 합', async () => {
  await rejects(saveOpts([{ name: '빨강', stock_total: 1 }, { name: ' 빨강 ', stock_total: 1 }]), /DUPLICATE_OPTION/)
  await saveOpts([{ name: '빨강', stock_total: 3 }, { name: '파랑', stock_total: 1 }])
  const o = await opts()
  assert.deepEqual(o.map((x) => [x.name, x.stock_total]), [['빨강', 3], ['파랑', 1]])
  assert.equal((await product('옵션키링')).stock_total, 4)
  const pub = await anon(`select name from public.product_options where product_id = $1`, [keyring.id])
  assert.equal(pub.rows.length, 2)
})
await test('옵션 상품: 옵션 필수, 옵션별 재고 · 상품 단위 1인 제한', async () => {
  const [red, blue] = await opts()
  await rejects(order(keyring.id, 1, { child_name: '옵션1' }), /OPTION_REQUIRED/)
  await rejects(orderLines([{ product_id: keyring.id, option_id: uuid(), quantity: 1 }], { child_name: '옵션1' }), /OPTION_UNAVAILABLE/)
  await rejects(orderLines([{ product_id: sticker.id, option_id: red.id, quantity: 1 }], { child_name: '옵션1' }), /OPTION_UNAVAILABLE/)
  await rejects(orderLines([{ product_id: keyring.id, option_id: blue.id, quantity: 2 }], { child_name: '옵션1' }), /OUT_OF_STOCK/)
  const r = await orderLines(
    [
      { product_id: keyring.id, option_id: red.id, quantity: 1 },
      { product_id: keyring.id, option_id: blue.id, quantity: 1 },
    ],
    { child_name: '옵션1' },
  )
  assert.deepEqual(r.items.map((i) => [i.option_name, i.quantity]).sort(), [['빨강', 1], ['파랑', 1]])
  // 상품 단위 1인 제한(3개): 빨강+파랑 2개를 이미 주문했으므로 2개 더는 불가
  await rejects(orderLines([{ product_id: keyring.id, option_id: red.id, quantity: 2 }], { child_name: '옵션1' }), /LIMIT_EXCEEDED/)
  const [red2, blue2] = await opts()
  assert.equal(red2.sold_count, 1)
  assert.equal(blue2.sold_count, 1)
  assert.equal((await product('옵션키링')).sold_count, 2)
  // 파랑 품절 (다른 유아)
  await rejects(orderLines([{ product_id: keyring.id, option_id: blue.id, quantity: 1 }], { child_name: '옵션2' }), /OUT_OF_STOCK/)
  // 취소하면 옵션 재고도 복구, 취소 해제하면 다시 차감
  const id = (await db.query(`select id from public.orders where order_no = $1`, [r.order_no])).rows[0].id
  await admin(`select public.admin_set_order_status($1, 'cancelled')`, [id])
  assert.deepEqual((await opts()).map((x) => x.sold_count), [0, 0])
  assert.equal((await product('옵션키링')).sold_count, 0)
  await admin(`select public.admin_set_order_status($1, 'received')`, [id])
  assert.deepEqual((await opts()).map((x) => x.sold_count), [1, 1])
})
await test('주문된 옵션은 삭제 불가, 재고를 주문 수보다 적게 못 함', async () => {
  const [red, blue] = await opts()
  await rejects(saveOpts([{ id: red.id, name: '빨강', stock_total: 2 }]), /OPTION_IN_USE/)
  await rejects(saveOpts([{ id: red.id, name: '빨강', stock_total: 0 }, { id: blue.id, name: '파랑', stock_total: 1 }]), /OPTION_STOCK_TOO_LOW/)
  // 이름 변경 · 순서 변경 · 재고 추가 · 새 옵션
  await saveOpts([{ id: blue.id, name: '하늘', stock_total: 4 }, { id: red.id, name: '빨강', stock_total: 2 }, { name: '노랑', stock_total: 5 }])
  const o = await opts()
  assert.deepEqual(o.map((x) => [x.name, x.stock_total, x.sold_count]), [['하늘', 4, 1], ['빨강', 2, 1], ['노랑', 5, 0]])
  const p = await product('옵션키링')
  assert.equal(p.stock_total - p.sold_count, 3 + 1 + 5)
})
await test('옵션 주문 삭제 · 전체 초기화 시 옵션 재고도 복구', async () => {
  const r = await admin(`select public.admin_reset_all_orders('주문초기화') n`)
  assert.ok(r.rows[0].n > 0)
  assert.deepEqual((await opts()).map((x) => x.sold_count), [0, 0, 0])
  const [sky] = await opts()
  const o = await orderLines([{ product_id: keyring.id, option_id: sky.id, quantity: 2 }], { child_name: '옵션3' })
  const id = (await db.query(`select id from public.orders where order_no = $1`, [o.order_no])).rows[0].id
  assert.equal((await opts())[0].sold_count, 2)
  await admin(`select public.admin_delete_orders(array[$1]::uuid[])`, [id])
  assert.equal((await opts())[0].sold_count, 0)
  assert.equal((await product('옵션키링')).sold_count, 0)
})
await test('옵션 없는 상품은 예전처럼 주문 가능 + 상세 사진 저장', async () => {
  const o = await order(postcard.id, 1, { child_name: '옵션없음' })
  assert.equal(o.items[0].option_name, null)
  const u = await admin(`update public.products set detail_images = array['products/d1.jpg'] where id = $1 returning detail_images`, [postcard.id])
  assert.deepEqual(u.rows[0].detail_images, ['products/d1.jpg'])
})

console.log('\n[관리자가 만드는 페이지]')
await test('보호자 / 관리자 아닌 교사는 페이지를 만들거나 고칠 수 없음', async () => {
  await rejects(anon(`insert into public.custom_pages (slug, title) values ('hack', '해킹')`), /permission denied/)
  await rejects(teacher(`insert into public.custom_pages (slug, title) values ('hack', '해킹')`), /row-level security/)
})
await test('관리자는 페이지를 만들고, 공개한 페이지만 보호자에게 보임', async () => {
  const blocks = JSON.stringify([{ type: 'heading', text: '작품' }, { type: 'button', label: '상품 보기', to: '/market' }])
  await admin(`insert into public.custom_pages (slug, title, blocks, is_published) values ('works', '작품 소개', $1::jsonb, true), ('draft', '준비 중', '[]', false)`, [blocks])
  const r = await anon(`select slug, blocks from public.custom_pages order by slug`)
  assert.deepEqual(r.rows.map((x) => x.slug), ['works'])
  assert.equal(r.rows[0].blocks[1].to, '/market')
  const t = await teacher(`update public.custom_pages set title = 'x' returning id`)
  assert.equal(t.rows.length, 0)
  await rejects(anon(`delete from public.custom_pages`), /permission denied/)
})
await test('페이지 주소는 영문 소문자 · 숫자 · - 만, 겹치면 안 됨', async () => {
  await rejects(admin(`insert into public.custom_pages (slug, title) values ('Bad Slug', 'x')`), /check constraint/)
  await rejects(admin(`insert into public.custom_pages (slug, title) values ('works', 'x')`), /unique|duplicate/)
  const d = await admin(`delete from public.custom_pages where slug = 'draft' returning id`)
  assert.equal(d.rows.length, 1)
})

console.log('\n[카테고리별 1인 구매 제한]')
await db.exec(`
  insert into public.categories (name, sort_order) values ('제한카테고리', 99);
  insert into public.products (name, is_published, stock_total, max_per_child, category_id)
    select '제한A', true, 10, 5, id from public.categories where name = '제한카테고리';
  insert into public.products (name, is_published, stock_total, max_per_child, category_id)
    select '제한B', true, 10, 5, id from public.categories where name = '제한카테고리';
`)
const limA = await product('제한A')
const limB = await product('제한B')
const catId = limA.category_id
await test('보호자 / 관리자 아닌 교사는 카테고리 제한을 바꿀 수 없음', async () => {
  await rejects(anon(`update public.categories set max_per_child = 99`), /permission denied/)
  const t = await teacher(`update public.categories set max_per_child = 99 returning id`)
  assert.equal(t.rows.length, 0)
  await rejects(admin(`update public.categories set max_per_child = 0 where id = $1`, [catId]), /check constraint/)
})
await test('제한 없으면 상품별 제한만 적용', async () => {
  const o = await orderLines([{ product_id: limA.id, quantity: 3 }, { product_id: limB.id, quantity: 3 }], { child_name: '카테고리0' })
  assert.ok(o.order_no)
})
await test('카테고리 제한: 같은 카테고리 상품을 합쳐서 계산 (이전 주문 포함, 취소 제외)', async () => {
  await admin(`update public.categories set max_per_child = 3 where id = $1`, [catId])
  const c = await anon(`select max_per_child from public.categories where id = $1`, [catId])
  assert.equal(c.rows[0].max_per_child, 3)
  // 한 주문 안에서 A 2 + B 2 = 4 > 3
  await rejects(orderLines([{ product_id: limA.id, quantity: 2 }, { product_id: limB.id, quantity: 2 }], { child_name: '카테고리1' }), /CATEGORY_LIMIT_EXCEEDED/)
  // A 2 주문 후 B 2 → 이전 주문 포함 4 > 3, 남은 1개
  const first = await orderLines([{ product_id: limA.id, quantity: 2 }], { child_name: '카테고리1' })
  const err = await rejects(orderLines([{ product_id: limB.id, quantity: 2 }], { child_name: '카테고리1' }), /CATEGORY_LIMIT_EXCEEDED/)
  assert.equal(err.hint, '1') // 남은 수량 1개
  await orderLines([{ product_id: limB.id, quantity: 1 }], { child_name: '카테고리1' })
  // 다른 유아는 따로 계산
  await orderLines([{ product_id: limB.id, quantity: 3 }], { child_name: '카테고리2' })
  // 취소하면 다시 주문 가능
  const id = (await db.query(`select id from public.orders where order_no = $1`, [first.order_no])).rows[0].id
  await admin(`select public.admin_set_order_status($1, 'cancelled')`, [id])
  await orderLines([{ product_id: limA.id, quantity: 2 }], { child_name: '카테고리1' })
  // 실패한 주문은 재고를 쓰지 않음
  assert.equal((await product('제한A')).sold_count, 3 + 2)
})
await test('카테고리 제한을 비우면 다시 제한 없음', async () => {
  await admin(`update public.categories set max_per_child = null where id = $1`, [catId])
  await orderLines([{ product_id: limA.id, quantity: 2 }], { child_name: '카테고리1' })
})

console.log('\n[응원의 말]')
const cheer = (no, pin, nick, msg) =>
  anon(`select public.add_cheer($1, $2, $3, $4) r`, [no, pin, nick, msg]).then((r) => r.rows[0].r)
const cheerOrder = await order(postcard.id, 1, { child_name: '응원1', pin: '5555' })
await test('주문번호 + 확인번호가 맞아야 응원을 남길 수 있음 (주문 1건당 1개)', async () => {
  assert.equal((await cheer(cheerOrder.order_no, '0000', '하늘맘', '화이팅')).error, 'ORDER_NOT_FOUND')
  assert.equal((await cheer('BG-NONE-NONE', '5555', '하늘맘', '화이팅')).error, 'ORDER_NOT_FOUND')
  assert.equal((await cheer(cheerOrder.order_no, '5555', '  ', '화이팅')).error, 'INVALID_NICKNAME')
  assert.equal((await cheer(cheerOrder.order_no, '5555', '하늘맘', 'x'.repeat(301))).error, 'INVALID_MESSAGE')
  assert.equal((await cheer(cheerOrder.order_no, '5555', ' 하늘   맘 ', ' 멋진 가게 응원해요! ')).ok, true)
  assert.equal((await cheer(cheerOrder.order_no, '5555', '또', '또')).error, 'CHEER_EXISTS')
  const r = await db.query(`select nickname, message, is_published from public.cheers`)
  assert.deepEqual(r.rows, [{ nickname: '하늘 맘', message: '멋진 가게 응원해요!', is_published: false }])
})
await test('공개 전에는 보호자에게 안 보이고, 관리자만 공개 · 삭제 가능', async () => {
  assert.equal((await anon(`select id from public.cheers`)).rows.length, 0)
  await rejects(anon(`insert into public.cheers (nickname, message) values ('a', 'b')`), /permission denied/)
  await rejects(anon(`update public.cheers set is_published = true`), /permission denied/)
  assert.equal((await teacher(`update public.cheers set is_published = true returning id`)).rows.length, 0)
  await rejects(admin(`select order_id from public.cheers`), /permission denied/) // 누구의 글인지 관리자도 모름
  const a = await admin(`select id from public.cheers`)
  assert.equal(a.rows.length, 1)
  await admin(`update public.cheers set is_published = true where id = $1`, [a.rows[0].id])
  const pub = await anon(`select nickname, message from public.cheers`)
  assert.equal(pub.rows[0].nickname, '하늘 맘')
  await admin(`delete from public.cheers where id = $1`, [a.rows[0].id])
  assert.equal((await anon(`select id from public.cheers`)).rows.length, 0)
})
await test('주문을 지워도 응원 글은 남음 (주문 연결만 끊김)', async () => {
  const o = await order(postcard.id, 1, { child_name: '응원2', pin: '6666' })
  assert.equal((await cheer(o.order_no, '6666', '익명', '고마워요')).ok, true)
  const id = (await db.query(`select id from public.orders where order_no = $1`, [o.order_no])).rows[0].id
  await admin(`select public.admin_delete_orders(array[$1]::uuid[])`, [id])
  const r = await db.query(`select order_id, nickname from public.cheers where nickname = '익명'`)
  assert.deepEqual(r.rows, [{ order_id: null, nickname: '익명' }])
})

console.log(`\n모든 테스트 통과 (${passed}개)`)
await db.close()
