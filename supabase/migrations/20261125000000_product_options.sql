-- =====================================================================
-- 상품 옵션 (색깔 · 모양 등) + 상세페이지 사진
--  * 옵션마다 재고를 따로 셉니다. (예: 빨강 5개, 파랑 3개)
--  * 1인 구매 제한은 상품 단위입니다. (빨강 1 + 파랑 1 = 2개로 계산)
--  * 상품의 총 재고/주문 수량(stock_total / sold_count)은 옵션 합계와 함께 맞춰져
--    기존 품절 표시 · 집계 화면이 그대로 동작합니다.
--  * 옵션 변경은 관리자 함수(admin_save_product_options)로만 가능 → 주문과 동시에 바꿔도 안전
-- =====================================================================

-- 1. 상세페이지 사진 (상품 상세 화면 아래쪽에 세로로 크게 보임)
alter table public.products
  add column if not exists detail_images text[] not null default '{}';
grant insert (detail_images), update (detail_images) on public.products to authenticated;

-- 2. 옵션 테이블
create table if not exists public.product_options (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  name        text not null check (char_length(btrim(name)) between 1 and 50),
  stock_total int  not null default 0 check (stock_total >= 0),
  sold_count  int  not null default 0 check (sold_count >= 0),
  sort_order  int  not null default 0,
  created_at  timestamptz not null default now(),
  constraint product_options_not_oversold check (sold_count <= stock_total)
);
create index if not exists product_options_product_idx on public.product_options (product_id, sort_order);

revoke all on public.product_options from anon, authenticated;
grant select on public.product_options to anon, authenticated;   -- 쓰기는 관리자 함수로만

alter table public.product_options enable row level security;
drop policy if exists "read options of published products" on public.product_options;
create policy "read options of published products" on public.product_options
  for select to anon, authenticated using (
    (select public.is_admin())
    or exists (select 1 from public.products p where p.id = product_id and p.is_published)
  );

-- 3. 주문 상품에 옵션 기록 (옵션 이름은 주문 당시 이름으로 보관)
alter table public.order_items
  add column if not exists option_id   uuid references public.product_options (id) on delete set null,
  add column if not exists option_name text;
alter table public.order_items drop constraint if exists order_items_order_id_product_id_key;
alter table public.order_items drop constraint if exists order_items_order_product_option_key;
alter table public.order_items
  add constraint order_items_order_product_option_key unique (order_id, product_id, option_id);

-- 4. 주문 요약 JSON 에 옵션 이름 포함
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
               'option_name', oi.option_name,
               'unit_price', oi.unit_price,
               'quantity', oi.quantity) order by oi.id)
        from public.order_items oi
       where oi.order_id = o.id), '[]'::jsonb)
  )
  from public.orders o
  where o.id = p_order_id;
$$;

-- 5. 주문 생성 (옵션 지원)
--  p_items: [{"product_id": "...", "option_id": "..."(옵션 상품만), "quantity": 1}, ...]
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
  v_line     record;
  v_product  public.products%rowtype;
  v_option   public.product_options%rowtype;
  v_has_opts boolean;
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
  if exists (
    select 1 from jsonb_array_elements(p_items) e
     where coalesce(e ->> 'option_id', '') <> ''
       and (e ->> 'option_id') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  ) then
    raise exception 'OPTION_UNAVAILABLE';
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

  -- 1단계: 상품 단위 (product_id 순서로 행 잠금 -> 교착 방지) ---------------
  for v_item in
    select (e ->> 'product_id')::uuid as product_id,
           sum((e ->> 'quantity')::int)::int as quantity,
           min((e ->> 'quantity')::int)::int as min_quantity
      from jsonb_array_elements(p_items) e
     group by 1
     order by 1
  loop
    if v_item.product_id is null or v_item.quantity is null
       or v_item.min_quantity < 1 or v_item.quantity > 99 then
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

    -- 같은 유아(학급+이름+확인번호)의 기존 주문 수량 합산 (옵션 구분 없이 상품 단위)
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
  end loop;

  -- 2단계: 줄(상품 + 옵션) 단위 -------------------------------------------
  for v_line in
    select (e ->> 'product_id')::uuid as product_id,
           nullif(e ->> 'option_id', '')::uuid as option_id,
           sum((e ->> 'quantity')::int)::int as quantity
      from jsonb_array_elements(p_items) e
     group by 1, 2
     order by 1, 2
  loop
    select * into v_product from public.products where id = v_line.product_id;
    v_has_opts := exists (select 1 from public.product_options where product_id = v_line.product_id);

    if v_has_opts then
      if v_line.option_id is null then
        raise exception 'OPTION_REQUIRED' using detail = v_product.name;
      end if;
      select * into v_option
        from public.product_options
       where id = v_line.option_id and product_id = v_line.product_id
         for update;
      if not found then
        raise exception 'OPTION_UNAVAILABLE' using detail = v_product.name;
      end if;
      if v_option.stock_total - v_option.sold_count < v_line.quantity then
        raise exception 'OUT_OF_STOCK'
          using detail = v_product.name || ' (' || v_option.name || ')',
                hint   = (v_option.stock_total - v_option.sold_count)::text;
      end if;
      update public.product_options
         set sold_count = sold_count + v_line.quantity
       where id = v_option.id;
    elsif v_line.option_id is not null then
      raise exception 'OPTION_UNAVAILABLE' using detail = v_product.name;
    end if;

    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity,
                                    option_id, option_name)
    values (v_order_id, v_product.id, v_product.name, v_product.price, v_line.quantity,
            case when v_has_opts then v_option.id end,
            case when v_has_opts then v_option.name end);
  end loop;

  return public._order_json(v_order_id) || jsonb_build_object('duplicate', false);
end;
$$;

-- 6. 재고 되돌리기 (취소 · 삭제) — 옵션 재고도 함께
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
    select product_id, option_id, quantity from public.order_items
     where order_id = p_order_id order by product_id, option_id
  loop
    perform 1 from public.products where id = v_item.product_id for update;
    update public.products
       set sold_count = greatest(sold_count - v_item.quantity, 0)
     where id = v_item.product_id;
    if v_item.option_id is not null then
      update public.product_options
         set sold_count = greatest(sold_count - v_item.quantity, 0)
       where id = v_item.option_id;
    end if;
  end loop;
end;
$$;

-- 7. 관리자 주문 상태 변경 (취소 해제 시 옵션 재고도 다시 확보)
create or replace function public.admin_set_order_status(p_order_id uuid, p_status text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_order   public.orders%rowtype;
  v_item    record;
  v_product public.products%rowtype;
  v_option  public.product_options%rowtype;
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
      select product_id, option_id, option_name, quantity from public.order_items
       where order_id = p_order_id order by product_id, option_id
    loop
      select * into v_product from public.products where id = v_item.product_id for update;
      if v_product.stock_total - v_product.sold_count < v_item.quantity then
        raise exception 'OUT_OF_STOCK'
          using detail = v_product.name,
                hint   = (v_product.stock_total - v_product.sold_count)::text;
      end if;
      if v_item.option_id is not null then
        select * into v_option from public.product_options where id = v_item.option_id for update;
        if v_option.stock_total - v_option.sold_count < v_item.quantity then
          raise exception 'OUT_OF_STOCK'
            using detail = v_product.name || ' (' || v_option.name || ')',
                  hint   = (v_option.stock_total - v_option.sold_count)::text;
        end if;
        update public.product_options set sold_count = sold_count + v_item.quantity where id = v_item.option_id;
      elsif v_item.option_name is not null then
        -- 주문 뒤에 옵션이 삭제됨
        raise exception 'OPTION_UNAVAILABLE' using detail = v_product.name || ' (' || v_item.option_name || ')';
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

-- 8. 전체 주문 초기화 — 옵션 재고도 처음 상태로
create or replace function public.admin_reset_all_orders(p_confirm text)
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
  if p_confirm is distinct from '주문초기화' then
    raise exception 'CONFIRM_REQUIRED';
  end if;

  lock table public.orders in share row exclusive mode;

  delete from public.orders;
  get diagnostics v_count = row_count;

  update public.products set sold_count = 0 where sold_count <> 0;
  update public.product_options set sold_count = 0 where sold_count <> 0;

  return v_count;
end;
$$;

-- 9. 관리자: 상품 옵션 저장 (전체 목록을 한 번에 저장)
--  p_options: [{"id": "...(기존 옵션만)", "name": "빨강", "stock_total": 5}, ...]
--  * 목록에서 빠진 옵션은 삭제 (이미 주문된 옵션은 삭제 불가)
--  * 빈 목록이면 옵션 없는 상품이 됨
create or replace function public.admin_save_product_options(p_product_id uuid, p_options jsonb)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_product public.products%rowtype;
  v_opt     record;
  v_old     public.product_options%rowtype;
  v_ids     uuid[];
  v_extra   int;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if p_options is null or jsonb_typeof(p_options) <> 'array' or jsonb_array_length(p_options) > 30 then
    raise exception 'INVALID_OPTIONS';
  end if;

  -- 주문 함수와 같은 순서(상품 → 옵션)로 잠금
  select * into v_product from public.products where id = p_product_id for update;
  if not found then
    raise exception 'PRODUCT_UNAVAILABLE';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_options) e
     where char_length(btrim(coalesce(e ->> 'name', ''))) not between 1 and 50
        or coalesce((e ->> 'stock_total')::int, -1) not between 0 and 100000
  ) then
    raise exception 'INVALID_OPTIONS';
  end if;
  if (select count(distinct lower(btrim(e ->> 'name'))) from jsonb_array_elements(p_options) e)
     <> jsonb_array_length(p_options) then
    raise exception 'DUPLICATE_OPTION';
  end if;

  select coalesce(array_agg((e ->> 'id')::uuid), '{}') into v_ids
    from jsonb_array_elements(p_options) e
   where coalesce(e ->> 'id', '') <> '';

  -- 빠진 옵션 삭제 (주문된 옵션은 막음)
  for v_old in
    select * from public.product_options
     where product_id = p_product_id and not (id = any (v_ids))
     order by id
       for update
  loop
    if v_old.sold_count > 0 then
      raise exception 'OPTION_IN_USE' using detail = v_old.name;
    end if;
    delete from public.product_options where id = v_old.id;
  end loop;

  -- 추가 / 수정
  for v_opt in
    select nullif(e ->> 'id', '')::uuid as id,
           btrim(e ->> 'name') as name,
           (e ->> 'stock_total')::int as stock_total,
           (ord - 1)::int as sort_order
      from jsonb_array_elements(p_options) with ordinality as t(e, ord)
  loop
    if v_opt.id is not null then
      select * into v_old from public.product_options
       where id = v_opt.id and product_id = p_product_id for update;
      if not found then
        raise exception 'OPTION_UNAVAILABLE';
      end if;
      if v_opt.stock_total < v_old.sold_count then
        raise exception 'OPTION_STOCK_TOO_LOW' using detail = v_opt.name, hint = v_old.sold_count::text;
      end if;
      update public.product_options
         set name = v_opt.name, stock_total = v_opt.stock_total, sort_order = v_opt.sort_order
       where id = v_opt.id;
    else
      insert into public.product_options (product_id, name, stock_total, sort_order)
      values (p_product_id, v_opt.name, v_opt.stock_total, v_opt.sort_order);
    end if;
  end loop;

  -- 옵션이 있으면 상품 총 재고 = 이미 주문된 수량 + 옵션별 남은 수량 합
  if exists (select 1 from public.product_options where product_id = p_product_id) then
    select coalesce(sum(stock_total - sold_count), 0)::int into v_extra
      from public.product_options where product_id = p_product_id;
    update public.products
       set stock_total = sold_count + v_extra
     where id = p_product_id;
  end if;
end;
$$;

revoke execute on function public.admin_save_product_options(uuid, jsonb) from public, anon;
grant  execute on function public.admin_save_product_options(uuid, jsonb) to authenticated;
-- create or replace 는 기존 권한을 유지하지만, 혹시 몰라 내부 함수 권한을 다시 확인
revoke execute on function public._order_json(uuid)    from public, anon, authenticated;
revoke execute on function public._release_stock(uuid) from public, anon, authenticated;
