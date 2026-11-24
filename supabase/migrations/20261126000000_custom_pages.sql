-- =====================================================================
-- 관리자가 직접 만드는 페이지 (예: /p/our-works)
--  * 페이지 내용은 '블록'(제목 · 글 · 사진 · 버튼)을 차례로 쌓아 만듭니다. (blocks jsonb)
--  * 공개한 페이지만 보호자가 볼 수 있고, 만들기 · 고치기 · 지우기는 관리자만 가능
--  * 사진은 site-assets 버킷(pages/ 폴더)에 저장
-- =====================================================================

create table if not exists public.custom_pages (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 40),
  title        text not null check (char_length(btrim(title)) between 1 and 100),
  blocks       jsonb not null default '[]'::jsonb
                 check (jsonb_typeof(blocks) = 'array' and pg_column_size(blocks) < 200000),
  is_published boolean not null default false,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

drop trigger if exists custom_pages_touch on public.custom_pages;
create trigger custom_pages_touch before update on public.custom_pages
  for each row execute function public.touch_updated_at();

revoke all on public.custom_pages from anon, authenticated;
grant select on public.custom_pages to anon, authenticated;
grant insert (slug, title, blocks, is_published, sort_order),
      update (slug, title, blocks, is_published, sort_order),
      delete
  on public.custom_pages to authenticated;

alter table public.custom_pages enable row level security;

drop policy if exists "read published pages" on public.custom_pages;
drop policy if exists "admin inserts pages" on public.custom_pages;
drop policy if exists "admin updates pages" on public.custom_pages;
drop policy if exists "admin deletes pages" on public.custom_pages;

create policy "read published pages" on public.custom_pages
  for select to anon, authenticated using (is_published or (select public.is_admin()));
create policy "admin inserts pages" on public.custom_pages
  for insert to authenticated with check ((select public.is_admin()));
create policy "admin updates pages" on public.custom_pages
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin deletes pages" on public.custom_pages
  for delete to authenticated using ((select public.is_admin()));
