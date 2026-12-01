import type { Category, PlayRecord, Product } from './types'

// Supabase 미연결(데모 모드)일 때만 사용하는 임시 데이터
export const MOCK_CATEGORIES: Category[] = [
  { id: 1, name: '그림·엽서', sort_order: 1, max_per_child: null },
  { id: 2, name: '문구', sort_order: 2, max_per_child: 1 },
  { id: 3, name: '생활', sort_order: 3, max_per_child: null },
  { id: 4, name: '놀잇감', sort_order: 4, max_per_child: null },
]

const p = (
  n: number,
  category_id: number,
  name: string,
  description: string,
  stock_total: number,
  sold_count: number,
  max_per_child: number,
  is_featured = false,
): Product => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  category_id,
  name,
  description,
  price: 0,
  stock_total,
  sold_count,
  max_per_child,
  images: [],
  detail_images: [],
  options: [],
  is_published: true,
  is_featured,
  sort_order: n,
})

const opt = (n: number, i: number, name: string, stock_total: number, sold_count: number) => ({
  id: `00000000-0000-4000-9000-0000000000${n}${i}`,
  name,
  stock_total,
  sold_count,
  sort_order: i,
})

export const MOCK_PRODUCTS: Product[] = [
  p(1, 1, '우리 반 그림 엽서 세트', '아이들이 직접 그린 그림으로 만든 엽서 4장 세트예요.\n어떤 그림이 들어갈지는 열어 봐야 알 수 있어요!', 30, 12, 1, true),
  p(2, 2, '반짝 스티커', '친구들이 고른 모양으로 만든 스티커 한 장이에요.', 40, 18, 2, true),
  p(3, 2, '나뭇잎 책갈피', '산책길에서 주운 나뭇잎을 코팅해 만든 책갈피예요.', 25, 25, 1),
  {
    ...p(4, 3, '알록달록 손수건', '물감 찍기 놀이로 무늬를 만든 손수건이에요.\n원하는 색을 골라 주세요.', 15, 4, 1, true),
    options: [opt(4, 1, '노랑', 6, 4), opt(4, 2, '하늘', 5, 0), opt(4, 3, '분홍', 4, 0)],
  },
  p(5, 4, '종이컵 전화기', '실과 종이컵으로 만든 전화기. 둘이서 놀아요!', 20, 7, 1),
  p(6, 4, '솔방울 친구', '솔방울에 눈과 옷을 붙여 만든 친구예요.', 10, 3, 1),
]

export const MOCK_PLAY_RECORDS: PlayRecord[] = [
  {
    id: 'demo-1',
    title: '우리가 가게를 연다면?',
    record_date: '2026-10-14',
    cover_image: null,
    images: [],
    child_quotes: '“가게에는 돈이 필요해!”\n“그럼 우리가 만든 걸 팔자.”',
    play_process: '시장 놀이를 하던 중 아이들이 직접 물건을 만들어 팔고 싶다는 이야기를 나누었습니다.',
    teacher_support: '아이들이 떠올린 상품 아이디어를 함께 적어 보고, 필요한 재료를 준비했습니다.',
    teacher_evaluation: '아이들이 서로의 생각을 듣고 합의하는 과정을 경험했습니다.',
    is_published: true,
    sort_order: 1,
  },
]
