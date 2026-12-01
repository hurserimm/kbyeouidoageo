-- =====================================================================
-- 카테고리별 1인 구매 제한
--  * 카테고리마다 "유아 1명당 이 카테고리 상품을 합쳐서 최대 N개"를 정할 수 있습니다.
--    (비워 두면 제한 없음. 상품별 1인 제한은 그대로 함께 적용)
--  * 이전 주문(취소 제외)도 함께 계산합니다.
--  * 주문 함수(place_order)는 그대로 두고, 주문 상품이 저장될 때 검사하는 트리거로 처리
--    (검사에 걸리면 주문 전체가 취소되고 재고도 원래대로)
-- =====================================================================

alter table public.categories
  add column if not exists max_per_child int check (max_per_child between 1 and 99);
grant insert (max_per_child), update (max_per_child) on public.categories to authenticated;

create or replace function public._check_category_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cat_id  bigint;
  v_limit   int;
  v_name    text;
  v_key     text;
  v_prev    int;
  v_current int;
begin
  v_cat_id := (select p.category_id from public.products p where p.id = new.product_id);
  if v_cat_id is null then
    return new;
  end if;
  v_limit := (select c.max_per_child from public.categories c where c.id = v_cat_id);
  if v_limit is null then
    return new;
  end if;
  v_name := (select c.name from public.categories c where c.id = v_cat_id);
  v_key := (select o.child_key from public.orders o where o.id = new.order_id);

  -- 카테고리 행 잠금: 같은 유아의 동시 주문이 함께 제한을 넘지 못하게 (상품 잠금 다음 순서)
  perform 1 from public.categories c where c.id = v_cat_id for update;

  -- 이전 주문(취소 제외)에서 이 카테고리 수량
  v_prev := (
    select coalesce(sum(oi.quantity), 0)::int
      from public.order_items oi
      join public.orders o on o.id = oi.order_id
      join public.products p on p.id = oi.product_id
     where o.child_key = v_key
       and o.status <> 'cancelled'
       and o.id <> new.order_id
       and p.category_id = v_cat_id);

  -- 이번 주문에서 이미 저장된 같은 카테고리 수량 + 지금 줄
  v_current := new.quantity + (
    select coalesce(sum(oi.quantity), 0)::int
      from public.order_items oi
      join public.products p on p.id = oi.product_id
     where oi.order_id = new.order_id
       and p.category_id = v_cat_id);

  if v_prev + v_current > v_limit then
    raise exception 'CATEGORY_LIMIT_EXCEEDED'
      using detail = v_name,
            hint   = greatest(v_limit - v_prev, 0)::text;
  end if;
  return new;
end;
$$;

revoke execute on function public._check_category_limit() from public, anon, authenticated;

drop trigger if exists order_items_category_limit on public.order_items;
create trigger order_items_category_limit
  before insert on public.order_items
  for each row execute function public._check_category_limit();
