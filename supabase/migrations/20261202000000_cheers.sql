-- =====================================================================
-- 응원의 말 (주문할 때 보호자가 선택으로 남기는 짧은 글)
--  * 실명 대신 닉네임으로 남깁니다. 주문 1건당 1개.
--  * 처음에는 비공개, 교사가 관리자 화면에서 공개해야 보호자 화면에 보입니다.
--  * 어느 주문의 글인지(order_id)는 중복 방지용으로만 쓰고 관리자 화면에도 보이지 않습니다.
-- =====================================================================

create table if not exists public.cheers (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid unique references public.orders (id) on delete set null,
  nickname     text not null check (char_length(btrim(nickname)) between 1 and 20),
  message      text not null check (char_length(btrim(message)) between 1 and 300),
  is_published boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists cheers_published_idx on public.cheers (is_published, created_at desc);

revoke all on public.cheers from anon, authenticated;
grant select (id, nickname, message, is_published, created_at) on public.cheers to anon, authenticated;
grant update (is_published), delete on public.cheers to authenticated;

alter table public.cheers enable row level security;

drop policy if exists "read published cheers" on public.cheers;
drop policy if exists "admin updates cheers" on public.cheers;
drop policy if exists "admin deletes cheers" on public.cheers;

create policy "read published cheers" on public.cheers
  for select to anon, authenticated using (is_published or (select public.is_admin()));
create policy "admin updates cheers" on public.cheers
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes cheers" on public.cheers
  for delete to authenticated using ((select public.is_admin()));

-- 응원의 말 남기기: 방금 한 주문의 주문번호 + 확인번호가 맞아야 저장 (아무나 글을 쓰지 못하게)
create or replace function public.add_cheer(p_order_no text, p_pin text, p_nickname text, p_message text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_nick     text;
  v_msg      text;
begin
  v_nick := btrim(regexp_replace(coalesce(p_nickname, ''), '\s+', ' ', 'g'));
  v_msg := btrim(coalesce(p_message, ''));
  if char_length(v_nick) < 1 or char_length(v_nick) > 20 then
    return jsonb_build_object('error', 'INVALID_NICKNAME');
  end if;
  if char_length(v_msg) < 1 or char_length(v_msg) > 300 then
    return jsonb_build_object('error', 'INVALID_MESSAGE');
  end if;

  v_order_id := public._verify_order(p_order_no, p_pin, true);
  if v_order_id is null then
    return jsonb_build_object('error', 'ORDER_NOT_FOUND');
  end if;
  if exists (select 1 from public.cheers c where c.order_id = v_order_id) then
    return jsonb_build_object('error', 'CHEER_EXISTS');
  end if;

  insert into public.cheers (order_id, nickname, message) values (v_order_id, v_nick, v_msg);
  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.add_cheer(text, text, text, text) from public;
grant execute on function public.add_cheer(text, text, text, text) to anon, authenticated;
