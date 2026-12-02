import { IS_DEMO } from './config'
import { supabase } from './supabase'
import { toAppError } from './errors'
import type { ButtonItem, LinkItem } from './pages'

export interface LabelValue {
  label: string
  value: string
  /** 선택: 함께 보일 사진 (site-assets 경로) */
  image?: string | null
}
export interface TitleBody {
  title: string
  body: string
  /** 선택: 함께 보일 사진 (site-assets 경로) */
  image?: string | null
}
export type FontScope = 'all' | 'headings' | 'none'
/** 판매하지 않는 구경용 물건 ('이런 물건을 팔아요!' 칸) */
export interface ShowcaseItem {
  /** 상세페이지 주소용 고유 값 (/showcase/:id) */
  id?: string
  title: string
  body: string
  image: string | null
  /** 상세페이지: 추가 사진 */
  images?: string[]
  /** 상세페이지: 자세한 설명 */
  detail?: string
}

export const newItemId = () => Math.random().toString(36).slice(2, 10)

/** 홈 화면 칸 (맨 위 큰 제목 영역 아래에 이 순서대로) */
export type HomeSectionId = 'info' | 'pick' | 'quotes' | 'cheers' | 'showcase' | 'intro'
export interface HomeSection {
  id: HomeSectionId
  visible: boolean
}
export const HOME_SECTION_LABEL: Record<HomeSectionId, string> = {
  info: '안내 칸 (일정 · 가격 등)',
  pick: '추천 상품',
  quotes: '책 명언 사진',
  showcase: '이런 물건을 팔아요! (구경용)',
  intro: '소개 박스',
  cheers: '응원의 말 (최근 글)',
}
const HOME_SECTION_IDS = Object.keys(HOME_SECTION_LABEL) as HomeSectionId[]

/** 관리자가 '사이트 설정'에서 바꿀 수 있는 모든 문구 · 이미지 · 색상 */
export interface SiteSettings {
  // 기본 정보
  eventName: string
  hosts: string
  dates: string
  retention: string
  // 로고
  logoText: string
  logoImage: string | null
  // 홈
  heroBadge: string
  heroTitle: string
  heroDescription: string
  heroImage: string | null
  infoItems: LabelValue[]
  pickEyebrow: string
  pickTitle: string
  pickButtonLabel: string
  introTitle: string
  introBody: string
  introImage: string | null
  introLinkLabel: string
  // 메뉴 · 버튼 · 홈 화면 순서
  navItems: LinkItem[]
  heroButtons: ButtonItem[]
  footerLinks: LinkItem[]
  homeSections: HomeSection[]
  // 아이들이 만든 책 명언 (사진 모음)
  quotesEyebrow: string
  quotesTitle: string
  quotesDescription: string
  quoteItems: ShowcaseItem[]
  // 응원의 말 (보호자가 주문할 때 닉네임으로 남기는 글)
  cheersEyebrow: string
  cheersTitle: string
  cheersDescription: string
  cheerPromptTitle: string
  cheerPromptBody: string
  cheerThanks: string
  // 이런 물건을 팔아요! (구경용, 주문 불가)
  showcaseEyebrow: string
  showcaseTitle: string
  showcaseDescription: string
  showcaseBadge: string
  showcaseItems: ShowcaseItem[]
  showcaseDetailNote: string
  // MARKET · 상품
  marketTitle: string
  marketDescription: string
  marketImage: string | null
  limitNote: string
  /** 보호자에게 남은 수량(재고) 표시 */
  showStock: boolean
  soldOutLabel: string
  soldOutImage: string | null
  soldOutButton: string
  // ABOUT
  aboutTitle: string
  aboutIntro: string
  aboutImage: string | null
  aboutStepsTitle: string
  aboutSteps: TitleBody[]
  aboutInfoTitle: string
  aboutInfo: LabelValue[]
  // 주문 완료
  orderCompleteTitle: string
  orderCompleteMessage: string
  orderCompleteImage: string | null
  // 푸터
  footerTagline: string
  footerNote: string
  footerImage: string | null
  // 놀이기록
  recordsTitle: string
  recordsDescription: string
  recordsImage: string | null
  // 디자인
  colors: { sun: string; cream: string; ink: string; sky: string; berry: string }
  fontScope: FontScope
}

export const DEFAULT_SETTINGS: SiteSettings = {
  eventName: '보고사고전시회',
  hosts: '아거반 · 라무반',
  dates: '2026년 12월 3일(목) ~ 4일(금)',
  retention: '행사 종료 후 2주 이내 (2026년 12월 18일까지)',
  logoText: '보고·사고 전시회',
  logoImage: null,
  heroBadge: '아거반 · 라무반',
  heroTitle: '보고\n사고\n전시회',
  heroDescription:
    '아이들이 직접 고르고 만들고 준비한 물건들을 소개해요. 마음에 드는 물건을 미리 주문하면 행사 날 아이 손에 전해 드려요.',
  heroImage: null,
  infoItems: [
    { label: '언제', value: '2026년 12월 3일(목) ~ 4일(금)' },
    { label: '가격', value: '모든 상품 0원 · 결제 없음' },
    { label: '받는 방법', value: '행사 기간에 아이 반에서 전달' },
  ],
  pickEyebrow: 'PICK',
  pickTitle: '아이들이 추천해요',
  pickButtonLabel: '전체 상품 보기',
  introLinkLabel: '준비 과정 보기',
  navItems: [{ label: 'ABOUT', to: '/about' }],
  heroButtons: [
    { label: '상품 보러 가기', to: '/market', style: 'primary' },
    { label: '전시회 이야기', to: '/about', style: 'ghost' },
  ],
  footerLinks: [
    { label: '상품 보기', to: '/market' },
    { label: '주문 조회 · 취소', to: '/order/lookup' },
    { label: '개인정보 수집·이용 안내', to: '/privacy' },
  ],
  homeSections: HOME_SECTION_IDS.map((id) => ({ id, visible: true })),
  introTitle:'보고, 고르고,\n사는 즐거움',
  introBody:
    '‘보고사고전시회’는 아거반과 라무반 친구들이 시장 놀이에서 출발해 직접 기획한 작은 전시회이자 가게예요. 어떤 물건을 팔지, 몇 개를 만들지, 가격표는 어떻게 붙일지 모두 아이들이 함께 정했어요.',
  introImage: null,
  quotesEyebrow: 'BOOK QUOTES',
  quotesTitle: '우리가 만든 책 명언',
  quotesDescription: '책을 읽고 마음에 남은 문장을 아이들이 직접 골라 적고 꾸몄어요.',
  quoteItems: [],
  cheersEyebrow: 'CHEERS',
  cheersTitle: '응원의 말',
  cheersDescription: '물건값 대신 가족들이 아이들에게 보내 준 응원이에요.',
  cheerPromptTitle: '아이들에게 응원의 말을 남겨 주시겠어요?',
  cheerPromptBody:
    '돈을 내는 대신, 물건을 만든 아이들에게 짧은 응원의 말을 전해 주세요.\n실명 대신 닉네임으로 남기고, 선생님이 확인한 뒤 응원 게시판에 보여요. (선택)',
  cheerThanks: '따뜻한 응원 고마워요! 선생님이 확인한 뒤 응원 게시판에 올라가요.',
  showcaseEyebrow: 'PREVIEW',
  showcaseTitle: '이런 물건을 팔아요!',
  showcaseDescription: '전시회에서 직접 만나 볼 수 있는 물건들이에요. 온라인 주문은 받지 않아요.',
  showcaseBadge: '구경해요',
  showcaseDetailNote: '이 물건은 전시회에서 구경만 할 수 있어요. 온라인 주문은 받지 않아요.',
  showcaseItems: [
    { id: 's1', title: '우리 반 그림 액자', body: '아이들이 그린 그림을 액자에 담았어요.', image: null },
    { id: 's2', title: '점토 친구들', body: '손으로 빚은 작은 동물 친구들이에요.', image: null },
    { id: 's3', title: '나뭇잎 모빌', body: '산책길에서 모은 나뭇잎으로 만들었어요.', image: null },
  ],
  marketTitle: '아이들이 준비한 물건',
  marketDescription: '모든 상품은 0원이에요. 유아 1명당 주문할 수 있는 수량이 정해져 있어요.',
  marketImage: null,
  showStock: false,
  limitNote: '같은 유아 이름으로 이전에 주문한 수량도 함께 계산돼요.',
  soldOutLabel: 'SOLD OUT',
  soldOutImage: null,
  soldOutButton: '품절되었어요',
  aboutTitle: '아이들이 만든\n작은 전시회이자 가게',
  aboutIntro:
    '‘보고사고전시회’는 아거반 · 라무반이 함께 준비한 전시회예요. 아이들이 상품을 정하고, 만들고, 소개하는 모든 과정을 직접 경험했어요. 물건 하나하나에 담긴 아이들의 생각을 함께 봐 주세요.',
  aboutImage: null,
  aboutStepsTitle: '준비한 과정',
  aboutSteps: [
    { title: '“우리도 가게를 열고 싶어!”', body: '시장 놀이를 하던 아이들이 진짜 물건을 팔아 보고 싶다는 이야기를 꺼냈어요. 아거반과 라무반이 힘을 합치기로 했어요.' },
    { title: '무엇을 팔까? 함께 고르기', body: '친구들과 투표하고 이야기를 나누며 우리가 만들 수 있는 물건, 사람들이 좋아할 물건을 골랐어요.' },
    { title: '만들고, 세고, 이름 붙이기', body: '그림을 그리고 오리고 붙이며 상품을 만들었어요. 몇 개를 만들었는지 세어 보고 상품 이름과 설명도 직접 지었어요.' },
    { title: '보고, 사고, 전시회!', body: '완성한 물건을 전시하고, 가족들이 미리 주문한 물건을 아이들이 직접 포장해 전해 드려요.' },
  ],
  aboutInfoTitle: '행사 안내',
  aboutInfo: [
    { label: '일정', value: '2026년 12월 3일(목) ~ 4일(금)' },
    { label: '함께하는 반', value: '아거반 · 라무반' },
    { label: '주문 방법', value: '온라인 상점에서 상품을 고르고 자녀 학급·이름을 적어 주문해요. (결제 없음, 모든 상품 0원)' },
    { label: '구매 제한', value: '상품마다 유아 1명당 주문할 수 있는 수량이 정해져 있어요. 준비한 수량이 모두 주문되면 품절돼요.' },
    { label: '상품 전달', value: '행사 기간에 아이 반으로 전달해요.' },
    { label: '주문 취소', value: '‘주문 조회 · 취소’ 메뉴에서 주문번호와 보호자 확인번호로 직접 취소할 수 있어요. (준비 시작 전까지)' },
  ],
  orderCompleteTitle: '주문이 접수됐어요!',
  orderCompleteMessage: '행사 기간에 아이 반에서 상품을 전해 드릴게요.',
  orderCompleteImage: null,
  footerTagline: '아거반 · 라무반이 함께 준비했어요.',
  footerNote: '모든 상품은 0원이며 실제 결제는 없습니다.',
  footerImage: null,
  recordsTitle: '아거반 놀이기록',
  recordsDescription: '보고사고전시회를 준비하며 아이들이 놀고, 묻고, 만들어 온 시간을 모았어요.',
  recordsImage: null,
  colors: { sun: '#ffcf3f', cream: '#fff9e7', ink: '#212121', sky: '#05b2f5', berry: '#fe5356' },
  fontScope: 'all',
}

/** 저장된 값(일부만 있을 수 있음)을 기본값과 합침 */
export function mergeSettings(raw: unknown): SiteSettings {
  const r = raw && typeof raw === 'object' ? (raw as Partial<SiteSettings>) : {}
  const out = { ...DEFAULT_SETTINGS } as Record<string, unknown>
  for (const k of Object.keys(DEFAULT_SETTINGS) as (keyof SiteSettings)[]) {
    const v = r[k]
    const d = DEFAULT_SETTINGS[k]
    if (v === undefined) continue
    if (k === 'colors') out[k] = { ...DEFAULT_SETTINGS.colors, ...(v as object) }
    else if (Array.isArray(d)) out[k] = Array.isArray(v) ? v : d
    else if (d === null || typeof d === typeof v) out[k] = v
  }

  // 예전 설정(버튼 2개를 글자로만 저장)을 새 버튼 목록으로 옮김
  const old = r as Record<string, unknown>
  if (!Array.isArray(old.heroButtons) && (typeof old.heroPrimaryLabel === 'string' || typeof old.heroSecondaryLabel === 'string')) {
    const btns: ButtonItem[] = []
    const first = typeof old.heroPrimaryLabel === 'string' ? old.heroPrimaryLabel : '상품 보러 가기'
    const second = typeof old.heroSecondaryLabel === 'string' ? old.heroSecondaryLabel : '전시회 이야기'
    if (first.trim()) btns.push({ label: first, to: '/market', style: 'primary' })
    if (second.trim()) btns.push({ label: second, to: '/about', style: 'ghost' })
    out.heroButtons = btns
  }

  // 구경용 물건: 상세페이지 주소용 id (예전 항목은 순서대로 s1, s2…; 저장하면 그대로 유지)
  const usedIds = new Set<string>()
  out.showcaseItems = (out.showcaseItems as ShowcaseItem[]).map((it, i) => {
    let id = typeof it?.id === 'string' && /^[a-z0-9]{1,20}$/.test(it.id) && !usedIds.has(it.id) ? it.id : `s${i + 1}`
    while (usedIds.has(id)) id = newItemId()
    usedIds.add(id)
    return { ...it, id, images: Array.isArray(it?.images) ? it.images : [], detail: typeof it?.detail === 'string' ? it.detail : '' }
  })

  // 홈 칸 순서: 모르는 칸은 빼고, 빠진 칸은 뒤에 붙임
  const seen = new Set<HomeSectionId>()
  const sections = (out.homeSections as HomeSection[])
    .filter((x) => x && HOME_SECTION_IDS.includes(x.id) && !seen.has(x.id) && seen.add(x.id))
    .map((x) => ({ id: x.id, visible: x.visible !== false }))
  for (const id of HOME_SECTION_IDS) if (!seen.has(id)) sections.push({ id, visible: true })
  out.homeSections = sections

  return out as unknown as SiteSettings
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  if (IS_DEMO || !supabase) return DEFAULT_SETTINGS
  const { data, error } = await supabase.from('site_settings').select('data').eq('id', 'site').maybeSingle()
  if (error) throw toAppError(error)
  return mergeSettings(data?.data)
}

export async function saveSiteSettings(s: SiteSettings): Promise<void> {
  if (!supabase) throw toAppError({ message: 'NOT_CONNECTED' })
  const { data, error } = await supabase.from('site_settings').update({ data: s }).eq('id', 'site').select('id')
  if (error) throw toAppError(error)
  if (!data || data.length === 0) throw toAppError({ message: 'FORBIDDEN' })
}

// ---------------------------------------------------------------------
// 색상 · 폰트 적용 (CSS 변수 덮어쓰기)
// ---------------------------------------------------------------------
const BODY_FONT = `'Pretendard Variable', Pretendard, -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', sans-serif`
const HAND_FONT = `'OngleipParkDahyeon', ${BODY_FONT}`

function shade(hex: string, amount: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return hex
  const n = parseInt(m[1], 16)
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(amount < 0 ? v * (1 + amount) : v + (255 - v) * amount)))
  const r = ch((n >> 16) & 255)
  const g = ch((n >> 8) & 255)
  const b = ch(n & 255)
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`
}

export function applyTheme(s: Pick<SiteSettings, 'colors' | 'fontScope'>) {
  const root = document.documentElement.style
  const c = s.colors
  root.setProperty('--color-sun', c.sun)
  root.setProperty('--color-sun-deep', shade(c.sun, -0.06))
  root.setProperty('--color-cream', c.cream)
  root.setProperty('--color-cream-deep', shade(c.cream, -0.05))
  root.setProperty('--color-ink', c.ink)
  root.setProperty('--color-sky', c.sky)
  root.setProperty('--color-berry', c.berry)
  root.setProperty('--font-sans', s.fontScope === 'all' ? HAND_FONT : BODY_FONT)
  root.setProperty('--font-display', s.fontScope === 'none' ? BODY_FONT : HAND_FONT)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', c.sun)
}
