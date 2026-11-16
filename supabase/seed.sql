-- 예시 데이터 (선택). 실제 상품은 관리자 페이지에서 등록하세요.
insert into public.categories (name, sort_order) values
  ('그림·엽서', 1),
  ('문구', 2),
  ('생활', 3),
  ('놀잇감', 4)
on conflict (name) do nothing;

insert into public.products (category_id, name, description, price, stock_total, max_per_child, is_published, is_featured, sort_order)
select c.id, p.name, p.description, 0, p.stock_total, p.max_per_child, true, p.is_featured, p.sort_order
from (values
  ('그림·엽서', '우리 반 그림 엽서 세트', '아이들이 직접 그린 그림으로 만든 엽서 4장 세트예요.', 30, 1, true, 1),
  ('문구',     '반짝 스티커',          '친구들이 고른 모양으로 만든 스티커 한 장이에요.',      40, 2, true, 2),
  ('문구',     '나뭇잎 책갈피',        '산책길에서 주운 나뭇잎을 코팅해 만든 책갈피예요.',     25, 1, false, 3),
  ('생활',     '알록달록 손수건',      '물감 찍기 놀이로 무늬를 만든 손수건이에요.',          15, 1, true, 4),
  ('놀잇감',   '종이컵 전화기',        '실과 종이컵으로 만든 전화기. 둘이서 놀아요!',          20, 1, false, 5),
  ('놀잇감',   '솔방울 친구',          '솔방울에 눈과 옷을 붙여 만든 친구예요.',              10, 1, false, 6)
) as p(category, name, description, stock_total, max_per_child, is_featured, sort_order)
join public.categories c on c.name = p.category;
