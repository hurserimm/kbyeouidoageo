-- =====================================================================
-- 사이트 설정 (관리자가 페이지 문구 · 이미지 · 색상 · 폰트를 직접 관리)
--   * 누구나 읽기 가능, 관리자만 수정
--   * site-assets 버킷: 대표 이미지 / 로고 / 품절 이미지 (공개, 쓰기는 관리자만)
-- =====================================================================

create table public.site_settings (
  id         text primary key default 'site' check (id = 'site'),   -- 한 줄만 사용
  data       jsonb not null default '{}'::jsonb
               check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 200000),
  updated_at timestamptz not null default now()
);
insert into public.site_settings (id) values ('site') on conflict (id) do nothing;

create trigger site_settings_touch before update on public.site_settings
  for each row execute function public.touch_updated_at();

revoke all on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant update (data) on public.site_settings to authenticated;

alter table public.site_settings enable row level security;

create policy "anyone reads site settings" on public.site_settings
  for select to anon, authenticated using (true);
create policy "admin updates site settings" on public.site_settings
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-assets', 'site-assets', true, 10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

create policy "admin writes site assets" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'site-assets' and (select public.is_admin()));
create policy "admin updates site assets" on storage.objects
  for update to authenticated
  using (bucket_id = 'site-assets' and (select public.is_admin()));
create policy "admin deletes site assets" on storage.objects
  for delete to authenticated
  using (bucket_id = 'site-assets' and (select public.is_admin()));
create policy "admin lists site assets" on storage.objects
  for select to authenticated
  using (bucket_id = 'site-assets' and (select public.is_admin()));
