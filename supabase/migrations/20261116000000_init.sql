-- =====================================================================
-- 보고사고전시회 온라인 상점 - 초기 스키마
--  * 모든 테이블 RLS 적용, 최소 권한 원칙
--  * 주문 생성/조회/취소, 재고 변경은 SECURITY DEFINER 함수에서만 처리
--  * 보호자(anon)는 공개 상품 / 공개 놀이기록만 직접 조회 가능
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- 1. 관리자
-- ---------------------------------------------------------------------
create table public.admin_profiles (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at   timestamptz not null default now()
);
comment on table public.admin_profiles is '관리자(교사) 권한. SQL Editor에서만 추가합니다.';

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_profiles where user_id = auth.uid()
  );
$$;

-- ---------------------------------------------------------------------
-- 2. 카테고리 / 상품
-- ---------------------------------------------------------------------
create table public.categories (
  id         bigint generated always as identity primary key,
  name       text not null unique check (char_length(btrim(name)) between 1 and 30),
  sort_order int  not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id            uuid primary key default gen_random_uuid(),
  category_id   bigint references public.categories (id) on delete set null,
  name          text not null check (char_length(btrim(name)) between 1 and 100),
  description   text not null default '' check (char_length(description) <= 5000),
  price         int  not null default 0 check (price >= 0),
  stock_total   int  not null default 0 check (stock_total >= 0),
  sold_count    int  not null default 0 check (sold_count >= 0),
  max_per_child int  not null default 1 check (max_per_child between 1 and 99),
  images        text[] not null default '{}',
  is_published  boolean not null default false,
  is_featured   boolean not null default false,
  sort_order    int  not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- 동시 주문이 어떤 경로로 들어와도 재고를 초과할 수 없도록 DB 수준에서 보장
  constraint products_not_oversold check (sold_count <= stock_total)
);
create index products_category_idx on public.products (category_id);
comment on column public.products.sold_count is '주문된 수량(취소 제외). 주문 함수만 변경합니다.';

-- ---------------------------------------------------------------------
-- 3. 주문
-- ---------------------------------------------------------------------
create table public.orders (
  id                      uuid primary key default gen_random_uuid(),
  order_no                text not null unique,
  request_id              uuid not null unique,      -- 중복 요청 방지
  class_name              text not null check (class_name in ('비비반', '키키반', '아거반', '라무반')),
  child_name              text,                      -- 개인정보 삭제 시 null
  child_key               text,                      -- 학급+이름+확인번호 해시 (동명이인 구분)
  pin_hash                text,                      -- 보호자 확인번호 bcrypt 해시
  status                  text not null default 'received'
                            check (status in ('received', 'ready', 'completed', 'cancelled')),
  privacy_consented_at    timestamptz not null,
  failed_lookup_count     int not null default 0,
  cancelled_at            timestamptz,
  cancelled_by            text check (cancelled_by in ('guardian', 'admin')),
  admin_memo              text not null default '' check (char_length(admin_memo) <= 1000),
  personal_data_purged_at timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);
create index orders_child_key_idx on public.orders (child_key) where status <> 'cancelled';
create index orders_created_at_idx on public.orders (created_at desc);

create table public.order_items (
  id           bigint generated always as identity primary key,
  order_id     uuid not null references public.orders (id) on delete cascade,
  product_id   uuid not null references public.products (id) on delete restrict,
  product_name text not null,
  unit_price   int  not null check (unit_price >= 0),
  quantity     int  not null check (quantity between 1 and 99),
  unique (order_id, product_id)
);
create index order_items_product_idx on public.order_items (product_id);

-- ---------------------------------------------------------------------
-- 4. 놀이기록
-- ---------------------------------------------------------------------
create table public.play_records (
  id                 uuid primary key default gen_random_uuid(),
  title              text not null check (char_length(btrim(title)) between 1 and 200),
  record_date        date not null default current_date,
  cover_image        text,
  images             text[] not null default '{}',
  child_quotes       text not null default '',
  play_process       text not null default '',
  teacher_support    text not null default '',
  teacher_evaluation text not null default '',
  is_published       boolean not null default false,
  sort_order         int not null default 0,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 5. updated_at 트리거
-- ---------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();
create trigger play_records_touch before update on public.play_records
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------
-- 6. 권한 (테이블/컬럼 단위) - 기본 권한을 모두 회수한 뒤 필요한 것만 부여
-- ---------------------------------------------------------------------
revoke all on public.admin_profiles, public.categories, public.products,
              public.orders, public.order_items, public.play_records
  from anon, authenticated;

grant select on public.admin_profiles to authenticated;

grant select on public.categories to anon, authenticated;
grant insert (name, sort_order), update (name, sort_order), delete
  on public.categories to authenticated;

grant select on public.products to anon, authenticated;
grant insert (category_id, name, description, price, stock_total, max_per_child,
              images, is_published, is_featured, sort_order),
      update (category_id, name, description, price, stock_total, max_per_child,
              images, is_published, is_featured, sort_order),
      delete
  on public.products to authenticated;   -- sold_count 는 직접 수정 불가

-- 주문: 관리자만 조회 (pin_hash 컬럼은 관리자에게도 노출하지 않음)
grant select (id, order_no, class_name, child_name, child_key, status,
              privacy_consented_at, cancelled_at, cancelled_by, admin_memo,
              personal_data_purged_at, created_at, updated_at)
  on public.orders to authenticated;
grant update (admin_memo) on public.orders to authenticated;
grant select on public.order_items to authenticated;

grant select on public.play_records to anon, authenticated;
grant insert, update, delete on public.play_records to authenticated;

-- 함수 실행 권한: 기본(PUBLIC) 회수 후 필요한 역할에만 부여
revoke execute on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. RLS
-- ---------------------------------------------------------------------
alter table public.admin_profiles enable row level security;
alter table public.categories     enable row level security;
alter table public.products       enable row level security;
alter table public.orders         enable row level security;
alter table public.order_items    enable row level security;
alter table public.play_records   enable row level security;

create policy "admin reads own profile" on public.admin_profiles
  for select to authenticated using (user_id = (select auth.uid()));

create policy "anyone reads categories" on public.categories
  for select to anon, authenticated using (true);
create policy "admin inserts categories" on public.categories
  for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates categories" on public.categories
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes categories" on public.categories
  for delete to authenticated using ((select public.is_admin()));

create policy "read published products" on public.products
  for select to anon, authenticated using (is_published or (select public.is_admin()));
create policy "admin inserts products" on public.products
  for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates products" on public.products
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes products" on public.products
  for delete to authenticated using ((select public.is_admin()));

create policy "admin reads orders" on public.orders
  for select to authenticated using ((select public.is_admin()));
create policy "admin updates orders" on public.orders
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "admin reads order items" on public.order_items
  for select to authenticated using ((select public.is_admin()));

create policy "read published play records" on public.play_records
  for select to anon, authenticated using (is_published or (select public.is_admin()));
create policy "admin inserts play records" on public.play_records
  for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates play records" on public.play_records
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes play records" on public.play_records
  for delete to authenticated using ((select public.is_admin()));

-- ---------------------------------------------------------------------
-- 8. 주문 관련 함수 (SECURITY DEFINER, 전체가 하나의 트랜잭션)
-- ---------------------------------------------------------------------

-- 이름 정규화: 앞뒤 공백 제거 + 연속 공백 1칸
create or replace function public._normalize_name(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(btrim(coalesce(p, '')), '\s+', ' ', 'g');
$$;

create or replace function public._child_key(p_class text, p_name text, p_pin text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(
    extensions.digest(p_class || '|' || lower(public._normalize_name(p_name)) || '|' || p_pin, 'sha256'),
    'hex');
$$;

create or replace function public._new_order_no()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea := extensions.gen_random_bytes(8);
  result text := '';
  i int;
begin
  for i in 0..7 loop
    result := result || substr(alphabet, (get_byte(bytes, i) % 32) + 1, 1);
    if i = 3 then result := result || '-'; end if;
  end loop;
  return 'BG-' || result;
end;
$$;

-- 주문 요약 JSON (보호자에게 반환)
create or replace function public._order_json(p_order_id uuid)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'order_no',   o.order_no,
    'class_name', o.class_name,
    'child_name', o.child_name,
    'status',     o.status,
    'created_at', o.created_at,
    'cancelled_at', o.cancelled_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'product_id', oi.product_id,
               'product_name', oi.product_name,
               'unit_price', oi.unit_price,
               'quantity', oi.quantity) order by oi.id)
        from public.order_items oi
       where oi.order_id = o.id), '[]'::jsonb)
  )
  from public.orders o
  where o.id = p_order_id;
$$;

-- 주문 생성
--  p_items: [{"product_id": "...", "quantity": 1}, ...]
create or replace function public.place_order(
  p_request_id      uuid,
  p_class_name      text,
  p_child_name      text,
  p_pin             text,
  p_items           jsonb,
  p_privacy_consent boolean
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name     text := public._normalize_name(p_child_name);
  v_key      text;
  v_existing public.orders%rowtype;
  v_order_id uuid;
  v_order_no text;
  v_item     record;
  v_product  public.products%rowtype;
  v_prev     int;
begin
  -- 입력 검증 ---------------------------------------------------------
  if p_request_id is null then
    raise exception 'INVALID_REQUEST';
  end if;
  if p_privacy_consent is not true then
    raise exception 'CONSENT_REQUIRED';
  end if;
  if p_class_name is null or p_class_name not in ('비비반', '키키반', '아거반', '라무반') then
    raise exception 'INVALID_CLASS';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 20 then
    raise exception 'INVALID_NAME';
  end if;
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    raise exception 'INVALID_PIN';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    raise exception 'EMPTY_CART';
  end if;

  v_key := public._child_key(p_class_name, v_name, p_pin);

  -- 중복 요청(같은 request_id) -> 기존 주문 반환 ----------------------
  select * into v_existing from public.orders where request_id = p_request_id;
  if found then
    if v_existing.child_key is distinct from v_key then
      raise exception 'DUPLICATE_REQUEST';
    end if;
    return public._order_json(v_existing.id) || jsonb_build_object('duplicate', true);
  end if;

  -- 주문 헤더 생성 (동시에 같은 request_id 가 들어오면 unique 위반) -----
  loop
    v_order_no := public._new_order_no();
    exit when not exists (select 1 from public.orders where order_no = v_order_no);
  end loop;

  begin
    insert into public.orders (order_no, request_id, class_name, child_name, child_key,
                               pin_hash, privacy_consented_at)
    values (v_order_no, p_request_id, p_class_name, v_name, v_key,
            extensions.crypt(p_pin, extensions.gen_salt('bf', 8)), now())
    returning id into v_order_id;
  exception when unique_violation then
    select * into v_existing from public.orders where request_id = p_request_id;
    if found and v_existing.child_key = v_key then
      return public._order_json(v_existing.id) || jsonb_build_object('duplicate', true);
    end if;
    raise exception 'DUPLICATE_REQUEST';
  end;

  -- 상품별 처리: product_id 순서로 행 잠금 -> 교착 방지 ------------------
  for v_item in
    select (e ->> 'product_id')::uuid as product_id,
           sum((e ->> 'quantity')::int)::int as quantity
      from jsonb_array_elements(p_items) e
     group by 1
     order by 1
  loop
    if v_item.product_id is null or v_item.quantity is null
       or v_item.quantity < 1 or v_item.quantity > 99 then
      raise exception 'INVALID_QUANTITY';
    end if;

    select * into v_product
      from public.products
     where id = v_item.product_id
       for update;

    if not found or not v_product.is_published then
      raise exception 'PRODUCT_UNAVAILABLE' using detail = coalesce(v_product.name, '');
    end if;

    if v_product.stock_total - v_product.sold_count < v_item.quantity then
      raise exception 'OUT_OF_STOCK'
        using detail = v_product.name,
              hint   = (v_product.stock_total - v_product.sold_count)::text;
    end if;

    -- 같은 유아(학급+이름+확인번호)의 기존 주문 수량 합산
    select coalesce(sum(oi.quantity), 0)::int into v_prev
      from public.order_items oi
      join public.orders o on o.id = oi.order_id
     where o.child_key = v_key
       and o.status <> 'cancelled'
       and o.id <> v_order_id
       and oi.product_id = v_product.id;

    if v_prev + v_item.quantity > v_product.max_per_child then
      raise exception 'LIMIT_EXCEEDED'
        using detail = v_product.name,
              hint   = greatest(v_product.max_per_child - v_prev, 0)::text;
    end if;

    update public.products
       set sold_count = sold_count + v_item.quantity
     where id = v_product.id;

    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity)
    values (v_order_id, v_product.id, v_product.name, v_product.price, v_item.quantity);
  end loop;

  return public._order_json(v_order_id) || jsonb_build_object('duplicate', false);
end;
$$;

-- 주문번호 + 확인번호 검증 (실패 횟수 기록, 10회 실패 시 잠금)
-- 성공: 주문 id, 실패: null (주문 존재 여부를 드러내지 않음)
create or replace function public._verify_order(p_order_no text, p_pin text, p_lock boolean)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  if p_order_no is null or p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return null;
  end if;

  if p_lock then
    select * into v_order from public.orders
     where order_no = upper(btrim(p_order_no)) for update;
  else
    select * into v_order from public.orders
     where order_no = upper(btrim(p_order_no));
  end if;

  if not found or v_order.pin_hash is null then
    return null;
  end if;
  if v_order.failed_lookup_count >= 10 then
    raise exception 'LOOKUP_LOCKED';
  end if;
  if v_order.pin_hash <> extensions.crypt(p_pin, v_order.pin_hash) then
    update public.orders set failed_lookup_count = failed_lookup_count + 1 where id = v_order.id;
    return null;
  end if;
  if v_order.failed_lookup_count > 0 then
    update public.orders set failed_lookup_count = 0 where id = v_order.id;
  end if;
  return v_order.id;
end;
$$;

-- 보호자 주문 조회
create or replace function public.lookup_order(p_order_no text, p_pin text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  v_id := public._verify_order(p_order_no, p_pin, false);
  if v_id is null then
    -- 오류 대신 결과로 반환해야 실패 횟수 기록이 롤백되지 않음
    return jsonb_build_object('error', 'ORDER_NOT_FOUND');
  end if;
  return public._order_json(v_id);
end;
$$;

-- 재고 복구 (내부용)
create or replace function public._release_stock(p_order_id uuid)
returns void
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_item record;
begin
  for v_item in
    select product_id, quantity from public.order_items
     where order_id = p_order_id order by product_id
  loop
    perform 1 from public.products where id = v_item.product_id for update;
    update public.products
       set sold_count = greatest(sold_count - v_item.quantity, 0)
     where id = v_item.product_id;
  end loop;
end;
$$;

-- 보호자 주문 취소 (접수 상태에서만 가능)
create or replace function public.cancel_order(p_order_no text, p_pin text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id     uuid;
  v_status text;
begin
  v_id := public._verify_order(p_order_no, p_pin, true);
  if v_id is null then
    return jsonb_build_object('error', 'ORDER_NOT_FOUND');
  end if;

  select status into v_status from public.orders where id = v_id;
  if v_status <> 'received' then
    return jsonb_build_object('error', 'CANNOT_CANCEL', 'status', v_status);
  end if;

  perform public._release_stock(v_id);
  update public.orders
     set status = 'cancelled', cancelled_at = now(), cancelled_by = 'guardian'
   where id = v_id;

  return public._order_json(v_id);
end;
$$;

-- 관리자: 주문 상태 변경 (취소 시 재고 복구, 취소 해제 시 재고 재차감)
create or replace function public.admin_set_order_status(p_order_id uuid, p_status text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_item  record;
  v_product public.products%rowtype;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if p_status not in ('received', 'ready', 'completed', 'cancelled') then
    raise exception 'INVALID_STATUS';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND';
  end if;
  if v_order.status = p_status then
    return public._order_json(p_order_id);
  end if;

  if p_status = 'cancelled' then
    perform public._release_stock(p_order_id);
    update public.orders
       set status = 'cancelled', cancelled_at = now(), cancelled_by = 'admin'
     where id = p_order_id;
  elsif v_order.status = 'cancelled' then
    -- 취소 해제: 재고 다시 확보
    for v_item in
      select product_id, quantity from public.order_items
       where order_id = p_order_id order by product_id
    loop
      select * into v_product from public.products where id = v_item.product_id for update;
      if v_product.stock_total - v_product.sold_count < v_item.quantity then
        raise exception 'OUT_OF_STOCK'
          using detail = v_product.name,
                hint   = (v_product.stock_total - v_product.sold_count)::text;
      end if;
      update public.products set sold_count = sold_count + v_item.quantity where id = v_item.product_id;
    end loop;
    update public.orders
       set status = p_status, cancelled_at = null, cancelled_by = null
     where id = p_order_id;
  else
    update public.orders set status = p_status where id = p_order_id;
  end if;

  return public._order_json(p_order_id);
end;
$$;

-- 관리자: 행사 종료 후 주문 개인정보 삭제 (상품/수량 집계는 유지)
create or replace function public.admin_purge_personal_data(p_confirm text)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if p_confirm is distinct from '개인정보삭제' then
    raise exception 'CONFIRM_REQUIRED';
  end if;

  update public.orders
     set child_name = null,
         child_key = null,
         pin_hash = null,
         admin_memo = '',
         personal_data_purged_at = now()
   where personal_data_purged_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- 내부 함수는 외부에서 호출 불가
revoke execute on function public._normalize_name(text)              from public, anon, authenticated;
revoke execute on function public._child_key(text, text, text)        from public, anon, authenticated;
revoke execute on function public._new_order_no()                     from public, anon, authenticated;
revoke execute on function public._order_json(uuid)                   from public, anon, authenticated;
revoke execute on function public._verify_order(text, text, boolean)  from public, anon, authenticated;
revoke execute on function public._release_stock(uuid)                from public, anon, authenticated;

revoke execute on function public.place_order(uuid, text, text, text, jsonb, boolean) from public;
revoke execute on function public.lookup_order(text, text)                             from public;
revoke execute on function public.cancel_order(text, text)                             from public;
revoke execute on function public.admin_set_order_status(uuid, text)                  from public, anon;
revoke execute on function public.admin_purge_personal_data(text)                     from public, anon;

grant execute on function public.place_order(uuid, text, text, text, jsonb, boolean) to anon, authenticated;
grant execute on function public.lookup_order(text, text)                             to anon, authenticated;
grant execute on function public.cancel_order(text, text)                             to anon, authenticated;
grant execute on function public.admin_set_order_status(uuid, text)                  to authenticated;
grant execute on function public.admin_purge_personal_data(text)                     to authenticated;

-- ---------------------------------------------------------------------
-- 9. Storage
--   product-images : 공개 버킷 (쓰기는 관리자만)
--   play-records   : 비공개 버킷 (공개된 기록에 연결된 사진만 서명 URL 발급 가능)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true,  10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('play-records',   'play-records',   false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

create policy "admin writes product images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_admin()));
create policy "admin updates product images" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));
create policy "admin deletes product images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));
create policy "admin lists product images" on storage.objects
  for select to authenticated
  using (bucket_id = 'product-images' and (select public.is_admin()));

create policy "read published play record photos" on storage.objects
  for select to anon, authenticated
  using (
    bucket_id = 'play-records'
    and (
      (select public.is_admin())
      or exists (
        select 1 from public.play_records r
         where r.is_published
           and (r.cover_image = objects.name or objects.name = any (r.images))
      )
    )
  );
create policy "admin writes play record photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'play-records' and (select public.is_admin()));
create policy "admin updates play record photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'play-records' and (select public.is_admin()));
create policy "admin deletes play record photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'play-records' and (select public.is_admin()));
