-- =====================================================================
-- 관리자: 주문 삭제 (선택 삭제 / 전체 초기화)
--  * 취소와 달리 주문이 목록에서 완전히 사라짐 (주문 상품도 함께 삭제)
--  * 삭제되는 주문이 차지하던 재고는 자동으로 되돌림
--  * 관리자만 실행 가능, 하나의 트랜잭션으로 처리 (실패 시 아무것도 바뀌지 않음)
-- =====================================================================

-- 고른 주문 삭제
create or replace function public.admin_delete_orders(p_order_ids uuid[])
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_order record;
  v_count int := 0;
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if p_order_ids is null or cardinality(p_order_ids) = 0 then
    return 0;
  end if;
  if cardinality(p_order_ids) > 5000 then
    raise exception 'TOO_MANY';
  end if;

  -- id 순서로 잠가 동시에 실행되는 다른 작업과 교착되지 않도록 함
  for v_order in
    select id, status from public.orders
     where id = any (p_order_ids)
     order by id
       for update
  loop
    if v_order.status <> 'cancelled' then
      perform public._release_stock(v_order.id);
    end if;
    delete from public.orders where id = v_order.id;   -- order_items 는 on delete cascade
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

-- 전체 주문 초기화 (행사 전 테스트 주문 정리용)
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

  -- 초기화하는 동안 새 주문이 끼어들지 못하게 잠금 (진행 중인 주문은 끝날 때까지 기다림)
  lock table public.orders in share row exclusive mode;

  delete from public.orders;
  get diagnostics v_count = row_count;

  -- 남은 주문이 없으므로 모든 상품의 주문 수량을 0으로 (= 재고 원상 복구)
  update public.products set sold_count = 0 where sold_count <> 0;

  return v_count;
end;
$$;

revoke execute on function public.admin_delete_orders(uuid[])   from public, anon;
revoke execute on function public.admin_reset_all_orders(text)  from public, anon;
grant  execute on function public.admin_delete_orders(uuid[])   to authenticated;
grant  execute on function public.admin_reset_all_orders(text)  to authenticated;
