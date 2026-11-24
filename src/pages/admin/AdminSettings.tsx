import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { errorMessage } from '../../lib/errors'
import { SITE_BUCKET, removeImages, siteImageUrl } from '../../lib/images'
import { useSite } from '../../lib/site'
import {
  DEFAULT_SETTINGS,
  newItemId,
  HOME_SECTION_LABEL,
  fetchSiteSettings,
  saveSiteSettings,
  type FontScope,
  type LabelValue,
  type ShowcaseItem,
  type SiteSettings,
  type TitleBody,
} from '../../lib/siteSettings'
import { cx } from '../../lib/format'
import { Alert, ErrorBox, Loading } from '../../components/States'
import { ImageListEditor } from './ImageListEditor'
import { LinkListEditor } from './LinkEditors'
import { adminListPages, type CustomPage } from '../../lib/pages'

type K = keyof SiteSettings
type TextKey = { [P in K]: SiteSettings[P] extends string ? P : never }[K]
type ImageKey =
  | 'logoImage'
  | 'heroImage'
  | 'introImage'
  | 'marketImage'
  | 'soldOutImage'
  | 'aboutImage'
  | 'orderCompleteImage'
  | 'footerImage'
  | 'recordsImage'

const IMAGE_KEYS: ImageKey[] = ['logoImage', 'heroImage', 'introImage', 'marketImage', 'soldOutImage', 'aboutImage', 'orderCompleteImage', 'footerImage', 'recordsImage']

/** 설정에 쓰인 모든 사이트 이미지 경로 (저장 후 안 쓰는 이미지 정리용) */
const allImages = (s: SiteSettings) => [
  ...IMAGE_KEYS.map((k) => s[k]),
  ...(s.showcaseItems ?? []).flatMap((it) => [it.image, ...(it.images ?? [])]),
  ...(s.quoteItems ?? []).map((it) => it.image),
  ...[...(s.infoItems ?? []), ...(s.aboutSteps ?? []), ...(s.aboutInfo ?? [])].map((it) => it.image),
].filter((p): p is string => !!p)

const SECTIONS: { id: string; title: string; keys: K[] }[] = [
  { id: 'basic', title: '기본 정보', keys: ['eventName', 'hosts', 'dates', 'retention'] },
  { id: 'design', title: '디자인 (로고 · 색상 · 폰트)', keys: ['logoText', 'logoImage', 'colors', 'fontScope'] },
  { id: 'menu', title: '메뉴 · 버튼 · 홈 화면 순서', keys: ['navItems', 'heroButtons', 'homeSections', 'footerLinks'] },
  {
    id: 'home',
    title: '홈 화면',
    keys: ['heroImage', 'heroBadge', 'heroTitle', 'heroDescription', 'infoItems', 'pickEyebrow', 'pickTitle', 'pickButtonLabel', 'introTitle', 'introBody', 'introImage', 'introLinkLabel'],
  },
  { id: 'quotes', title: '책 명언 (아이들이 만든 사진 모음)', keys: ['quotesEyebrow', 'quotesTitle', 'quotesDescription', 'quoteItems'] },
  {
    id: 'showcase',
    title: '이런 물건을 팔아요! (구경용)',
    keys: ['showcaseEyebrow', 'showcaseTitle', 'showcaseDescription', 'showcaseBadge', 'showcaseItems', 'showcaseDetailNote'],
  },
  { id: 'market', title: '상품 · 품절 표시', keys: ['marketTitle', 'marketDescription', 'marketImage', 'limitNote', 'soldOutLabel', 'soldOutImage', 'soldOutButton'] },
  { id: 'about', title: 'ABOUT 화면', keys: ['aboutTitle', 'aboutIntro', 'aboutImage', 'aboutStepsTitle', 'aboutSteps', 'aboutInfoTitle', 'aboutInfo'] },
  { id: 'etc', title: '주문 완료 · 푸터 · 놀이기록', keys: ['orderCompleteTitle', 'orderCompleteMessage', 'orderCompleteImage', 'footerTagline', 'footerNote', 'footerImage', 'recordsTitle', 'recordsDescription', 'recordsImage'] },
]

const COLOR_LABELS: { key: keyof SiteSettings['colors']; label: string; hint: string }[] = [
  { key: 'sun', label: '메인 색', hint: '홈 상단 배경, 강조 버튼' },
  { key: 'cream', label: '배경 색', hint: '페이지 바탕' },
  { key: 'ink', label: '글자 · 버튼 색', hint: '본문 글자, 검은 버튼' },
  { key: 'sky', label: '포인트 색', hint: '작은 제목(MARKET, PICK 등)' },
  { key: 'berry', label: '품절 · 경고 색', hint: '품절 표시, 오류 문구' },
]

const FONT_OPTIONS: { value: FontScope; label: string; desc: string }[] = [
  { value: 'all', label: '전체 손글씨', desc: '제목과 본문 모두 박다현체 (관리자 화면은 항상 기본 글꼴)' },
  { value: 'headings', label: '제목만 손글씨', desc: '본문은 읽기 쉬운 기본 글꼴' },
  { value: 'none', label: '기본 글꼴', desc: '손글씨 사용 안 함' },
]

function Field({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div>
      {htmlFor ? (
        <label htmlFor={htmlFor} className="label">
          {label}
        </label>
      ) : (
        <span className="label">{label}</span>
      )}
      {children}
      {hint && <p className="mt-1 text-xs text-ink-mute">{hint}</p>}
    </div>
  )
}

export default function AdminSettings() {
  const site = useSite()
  const [initial, setInitial] = useState<SiteSettings | null>(null)
  const [form, setForm] = useState<SiteSettings | null>(null)
  const [loadError, setLoadError] = useState<unknown>(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [pages, setPages] = useState<CustomPage[]>([])

  useEffect(() => {
    // 링크로 고를 수 있는 '내가 만든 페이지' (SQL 미실행이면 빈 목록)
    adminListPages().then(setPages).catch(() => setPages([]))
    fetchSiteSettings()
      .then((s) => {
        setInitial(s)
        setForm(s)
      })
      .catch(setLoadError)
  }, [])

  // 편집 중인 색상 · 폰트를 이 화면에 바로 미리 적용 (저장 전)
  const { preview } = site
  useEffect(() => {
    preview(form)
  }, [form, preview])
  useEffect(() => () => preview(null), [preview])

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(initial), [form, initial])

  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])

  if (loadError)
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl">사이트 설정</h1>
        <div className="mt-6">
          <Alert>
            사이트 설정 테이블이 아직 없어요. Supabase SQL Editor에서 <b>supabase/migrations/20261117000000_site_settings.sql</b>을 실행해 주세요.
          </Alert>
        </div>
        <ErrorBox error={loadError} />
      </div>
    )
  if (!form || !initial) return <Loading />

  const set = <P extends K>(k: P, v: SiteSettings[P]) => {
    setMsg(null)
    setForm((f) => (f ? { ...f, [k]: v } : f))
  }

  const text = (k: TextKey, label: string, opts: { multiline?: boolean; hint?: string; max?: number } = {}) => (
    <Field key={k} label={label} hint={opts.hint} htmlFor={`f-${k}`}>
      {opts.multiline ? (
        <textarea id={`f-${k}`} className="field min-h-24" value={form[k]} maxLength={opts.max ?? 2000} onChange={(e) => set(k, e.target.value)} />
      ) : (
        <input id={`f-${k}`} className="field" value={form[k]} maxLength={opts.max ?? 200} onChange={(e) => set(k, e.target.value)} />
      )}
    </Field>
  )

  const image = (k: ImageKey, label: string, hint: string) => (
    <Field key={k} label={label}>
      <div className="w-40">
        <ImageListEditor
          bucket={SITE_BUCKET}
          folder="site"
          value={form[k] ? [form[k]!] : []}
          onChange={(v) => set(k, v[0] ?? null)}
          resolveUrl={siteImageUrl}
          max={1}
          hint={hint}
        />
      </div>
    </Field>
  )

  const pairList = <P extends 'infoItems' | 'aboutInfo' | 'aboutSteps'>(k: P, label: string, a: string, b: string, hint?: string) => {
    const list = form[k] as (LabelValue | TitleBody)[]
    const [ka, kb] = k === 'aboutSteps' ? (['title', 'body'] as const) : (['label', 'value'] as const)
    const update = (next: (LabelValue | TitleBody)[]) => set(k, next as SiteSettings[P])
    return (
      <Field key={k} label={label} hint={hint ?? '왼쪽 + 칸을 눌러 항목마다 사진을 넣을 수 있어요. (선택)'}>
        <div className="space-y-2">
          {list.map((item, i) => {
            const rec = item as unknown as Record<string, string> & { image?: string | null }
            return (
              <div key={i} className="flex gap-2 rounded-2xl bg-cream p-2">
                <div className="w-20 shrink-0 sm:w-24">
                  <ImageListEditor
                    bucket={SITE_BUCKET}
                    folder="site"
                    value={rec.image ? [rec.image] : []}
                    onChange={(v) => update(list.map((x, j) => (j === i ? { ...x, image: v[0] ?? null } : x)))}
                    resolveUrl={siteImageUrl}
                    max={1}
                    compact
                  />
                </div>
                <div className="grid flex-1 content-start gap-2 sm:grid-cols-[12rem_1fr]">
                  <input className="field py-2" placeholder={a} value={rec[ka]} maxLength={100}
                    onChange={(e) => update(list.map((x, j) => (j === i ? { ...x, [ka]: e.target.value } : x)))} />
                  <textarea className="field min-h-11 py-2" rows={k === 'aboutSteps' ? 2 : 1} placeholder={b} value={rec[kb]} maxLength={1000}
                    onChange={(e) => update(list.map((x, j) => (j === i ? { ...x, [kb]: e.target.value } : x)))} />
                </div>
                <div className="flex flex-col gap-1">
                  <button type="button" className="rounded-full px-2 py-1 text-sm hover:bg-white disabled:opacity-30" disabled={i === 0} aria-label="위로"
                    onClick={() => { const n = [...list]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; update(n) }}>↑</button>
                  <button type="button" className="rounded-full px-2 py-1 text-sm hover:bg-white disabled:opacity-30" disabled={i === list.length - 1} aria-label="아래로"
                    onClick={() => { const n = [...list]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; update(n) }}>↓</button>
                  <button type="button" className="rounded-full px-2 py-1 text-sm text-berry hover:bg-white" aria-label="삭제"
                    onClick={() => update(list.filter((_, j) => j !== i))}>✕</button>
                </div>
              </div>
            )
          })}
          <button type="button" className="rounded-2xl border-2 border-dashed border-line px-4 py-2 text-sm font-bold text-ink-soft hover:border-ink"
            onClick={() => update([...list, { [ka]: '', [kb]: '' } as unknown as LabelValue])}>
            + 항목 추가
          </button>
        </div>
      </Field>
    )
  }

  const showcaseList = (
    k: 'showcaseItems' | 'quoteItems' = 'showcaseItems',
    o: { label: string; hint: string; folder: string; noun: string; titlePh: string; bodyPh: string } = {
      label: '전시 물건',
      hint: '홈 화면과 MARKET 아래쪽에 나와요. 누르면 상세페이지를 볼 수 있지만 장바구니 버튼이 없어 주문은 안 돼요. 모두 지우면 칸이 숨겨져요.',
      folder: 'showcase',
      noun: '전시 물건',
      titlePh: '물건 이름',
      bodyPh: '짧은 설명 (선택)',
    },
  ) => {
    const list = form[k]
    const update = (next: ShowcaseItem[]) => set(k, next)
    const change = (i: number, patch: Partial<ShowcaseItem>) => update(list.map((x, j) => (j === i ? { ...x, ...patch } : x)))
    const move = (i: number, d: number) => {
      const n = [...list]
      ;[n[i], n[i + d]] = [n[i + d], n[i]]
      update(n)
    }
    return (
      <Field key={k} label={o.label} hint={o.hint}>
        <div className="space-y-3">
          {list.map((it, i) => (
            <div key={i} className="flex gap-3 rounded-2xl bg-cream p-3">
              <div className="w-28 shrink-0 sm:w-32">
                <ImageListEditor
                  bucket={SITE_BUCKET}
                  folder={o.folder}
                  value={it.image ? [it.image] : []}
                  onChange={(v) => change(i, { image: v[0] ?? null })}
                  resolveUrl={siteImageUrl}
                  max={1}
                  compact
                />
              </div>
              <div className="grid flex-1 content-start gap-2">
                <input className="field py-2" placeholder={o.titlePh} aria-label={`${o.noun} ${i + 1} 제목`} value={it.title} maxLength={100}
                  onChange={(e) => change(i, { title: e.target.value })} />
                <textarea className="field min-h-16 py-2" rows={2} placeholder={o.bodyPh} aria-label={`${o.noun} ${i + 1} 설명`} value={it.body} maxLength={500}
                  onChange={(e) => change(i, { body: e.target.value })} />
                {k === 'showcaseItems' && (
                  <details className="rounded-xl bg-white px-3 py-2" open={!!(it.detail || it.images?.length)}>
                    <summary className="cursor-pointer text-sm font-bold text-ink-soft">
                      상세페이지 내용 (자세한 설명 · 사진 더 넣기)
                    </summary>
                    <div className="mt-2 grid gap-2">
                      <textarea className="field min-h-24 py-2" placeholder="상세페이지에만 보이는 자세한 설명 (선택)" aria-label={`${o.noun} ${i + 1} 자세한 설명`}
                        value={it.detail ?? ''} maxLength={3000} onChange={(e) => change(i, { detail: e.target.value })} />
                      <ImageListEditor bucket={SITE_BUCKET} folder={o.folder} value={it.images ?? []} onChange={(v) => change(i, { images: v })}
                        resolveUrl={siteImageUrl} max={8} ordered hint="상세페이지에서 왼쪽 큰 사진 다음에 넘겨 볼 수 있는 사진이에요. (최대 8장)" />
                      {it.id && (
                        <a href={`/showcase/${it.id}`} target="_blank" rel="noreferrer" className="w-fit text-xs font-bold underline">
                          상세페이지 열어 보기 ↗ (저장한 뒤)
                        </a>
                      )}
                    </div>
                  </details>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <button type="button" className="rounded-full px-2 py-1 text-sm hover:bg-white disabled:opacity-30" disabled={i === 0} aria-label="위로" onClick={() => move(i, -1)}>↑</button>
                <button type="button" className="rounded-full px-2 py-1 text-sm hover:bg-white disabled:opacity-30" disabled={i === list.length - 1} aria-label="아래로" onClick={() => move(i, 1)}>↓</button>
                <button type="button" className="rounded-full px-2 py-1 text-sm text-berry hover:bg-white" aria-label="삭제"
                  onClick={() => update(list.filter((_, j) => j !== i))}>✕</button>
              </div>
            </div>
          ))}
          <button type="button" className="rounded-2xl border-2 border-dashed border-line px-4 py-2 text-sm font-bold text-ink-soft hover:border-ink"
            disabled={list.length >= 40}
            onClick={() => update([...list, { id: newItemId(), title: '', body: '', image: null, images: [], detail: '' }])}>
            + {o.noun} 추가
          </button>
        </div>
      </Field>
    )
  }

  const renderKey = (k: K): ReactNode => {
    switch (k) {
      case 'eventName': return text(k, '행사 이름', { hint: '브라우저 탭 제목, 푸터, 개인정보 안내에 쓰여요.' })
      case 'hosts': return text(k, '함께하는 반')
      case 'dates': return text(k, '행사 일정', { hint: '홈 화면 큰 제목 아래와 푸터에 보여요.' })
      case 'retention': return text(k, '개인정보 보관 기간', { hint: '주문서의 개인정보 안내에 그대로 들어가요.' })
      case 'logoText': return text(k, '로고 글자', { hint: '비워 두면 로고 이미지만 보여요.' })
      case 'logoImage': return image(k, '로고 이미지', '정사각형 PNG(투명 배경) 추천. 없으면 기본 웃는 얼굴 로고.')
      case 'heroImage': return image(k, '대표 이미지', '홈 맨 위 오른쪽에 크게, 올린 사진 비율 그대로 보여요. 없으면 기본 그림.')
      case 'heroBadge': return text(k, '대표 문구 위 작은 배지')
      case 'heroTitle': return text(k, '큰 제목', { multiline: true, hint: '줄바꿈한 대로 보여요. 마지막 줄은 외곽선 글씨가 돼요.' })
      case 'heroDescription': return text(k, '큰 제목 아래 설명', { multiline: true })
      case 'pickButtonLabel': return text(k, '추천 상품 아래 버튼 (MARKET으로)', { hint: '비워 두면 버튼이 숨겨져요.' })
      case 'introLinkLabel': return text(k, '소개 박스 링크 (ABOUT으로)', { hint: '비워 두면 링크가 숨겨져요.' })
      case 'navItems':
        return (
          <Field key={k} label="맨 위 메뉴" hint="오른쪽 장바구니 아이콘은 항상 보여요. 휴대폰에서 메뉴가 많으면 옆으로 밀어서 볼 수 있어요.">
            <LinkListEditor value={form.navItems} onChange={(v) => set('navItems', v)} pages={pages} noun="메뉴" max={8} newItem={() => ({ label: '', to: '/market' })} />
          </Field>
        )
      case 'heroButtons':
        return (
          <Field key={k} label="홈 맨 위 버튼" hint="홈 화면 큰 제목 아래에 보이는 버튼이에요. 모두 지우면 버튼이 없어요.">
            <LinkListEditor value={form.heroButtons} onChange={(v) => set('heroButtons', v)} pages={pages} withStyle noun="버튼" max={6}
              newItem={() => ({ label: '', to: '/market', style: 'ghost' })} />
          </Field>
        )
      case 'footerLinks':
        return (
          <Field key={k} label="맨 아래 링크" hint="모든 화면 맨 아래(푸터)에 보여요. '교사용' 링크는 항상 있어요.">
            <LinkListEditor value={form.footerLinks} onChange={(v) => set('footerLinks', v)} pages={pages} noun="링크" max={10} newItem={() => ({ label: '', to: '/' })} />
          </Field>
        )
      case 'homeSections': {
        const list = form.homeSections
        const update = (next: typeof list) => set('homeSections', next)
        return (
          <Field key={k} label="홈 화면 칸 순서 · 보이기" hint="맨 위 큰 제목 영역 아래에 이 순서대로 보여요. 체크를 끄면 숨겨져요. (내용은 그대로 남아요)">
            <div className="space-y-2">
              {list.map((x, i) => (
                <div key={x.id} className={cx('flex items-center gap-3 rounded-2xl p-2 pl-4', x.visible ? 'bg-cream' : 'bg-cream/40 text-ink-mute')}>
                  <label className="flex flex-1 cursor-pointer items-center gap-3 font-bold">
                    <input type="checkbox" className="h-5 w-5 accent-ink" checked={x.visible}
                      onChange={(e) => update(list.map((y, j) => (j === i ? { ...y, visible: e.target.checked } : y)))} />
                    <span>
                      <span className="mr-2 text-xs tabular-nums text-ink-mute">{i + 1}</span>
                      {HOME_SECTION_LABEL[x.id]}
                    </span>
                    {!x.visible && <span className="badge bg-line text-ink-soft">숨김</span>}
                  </label>
                  <button type="button" className="rounded-full px-2 py-1 text-sm hover:bg-white disabled:opacity-30" disabled={i === 0} aria-label={`${HOME_SECTION_LABEL[x.id]} 위로`}
                    onClick={() => { const n = [...list]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; update(n) }}>↑</button>
                  <button type="button" className="rounded-full px-2 py-1 text-sm hover:bg-white disabled:opacity-30" disabled={i === list.length - 1} aria-label={`${HOME_SECTION_LABEL[x.id]} 아래로`}
                    onClick={() => { const n = [...list]; [n[i + 1], n[i]] = [n[i], n[i + 1]]; update(n) }}>↓</button>
                </div>
              ))}
            </div>
          </Field>
        )
      }
      case 'infoItems': return pairList(k, '안내 칸 (일정 · 가격 등)', '제목', '내용')
      case 'pickEyebrow': return text(k, '추천 상품 작은 제목')
      case 'pickTitle': return text(k, '추천 상품 제목')
      case 'introTitle': return text(k, '소개 박스 제목', { multiline: true, hint: '두 번째 줄부터는 형광펜 강조로 보여요.' })
      case 'introBody': return text(k, '소개 박스 내용', { multiline: true })
      case 'introImage': return image(k, '소개 박스 사진', '소개 박스 오른쪽에 보여요. (선택)')
      case 'marketImage': return image(k, 'MARKET 배너 사진', 'MARKET 제목 옆(휴대폰에서는 아래)에 보여요. 가로로 긴 사진 추천. (선택)')
      case 'aboutImage': return image(k, 'ABOUT 대표 사진', 'ABOUT 소개 글 옆에 크게 보여요. (선택)')
      case 'orderCompleteImage': return image(k, '주문 완료 사진', '주문 완료 화면의 체크 표시 대신 보여요. (선택)')
      case 'footerImage': return image(k, '푸터 사진', '모든 화면 맨 아래 행사 이름 위에 작게 보여요. (선택)')
      case 'recordsImage': return image(k, '놀이기록 전시관 사진', '전시관 맨 위 제목 옆에 보여요. (선택)')
      case 'showcaseEyebrow': return text(k, '작은 제목')
      case 'showcaseTitle': return text(k, '제목')
      case 'showcaseDescription': return text(k, '설명', { multiline: true })
      case 'showcaseBadge': return text(k, '사진 위 작은 표시', { hint: '예) 구경해요, 전시만 해요. 비워 두면 표시하지 않아요.' })
      case 'showcaseItems': return showcaseList()
      case 'showcaseDetailNote': return text(k, '상세페이지 안내 문구', { multiline: true, hint: '구경용 물건 상세페이지에서 장바구니 버튼 대신 보이는 안내예요.' })
      case 'quotesEyebrow': return text(k, '작은 제목')
      case 'quotesTitle': return text(k, '제목')
      case 'quotesDescription': return text(k, '설명', { multiline: true })
      case 'quoteItems':
        return showcaseList('quoteItems', {
          label: '책 명언 사진',
          hint: '홈 화면 추천 상품 아래에 사진 모음으로 보여요. 사진은 잘리지 않고 올린 비율 그대로 보이고, 누르면 크게 볼 수 있어요. 사진이 하나도 없으면 칸이 숨겨져요.',
          folder: 'quotes',
          noun: '책 명언',
          titlePh: '제목 (선택) 예) 「강아지똥」을 읽고 · 김하늘',
          bodyPh: '짧은 설명 (선택)',
        })
      case 'marketTitle': return text(k, 'MARKET 제목')
      case 'marketDescription': return text(k, 'MARKET 설명', { multiline: true })
      case 'limitNote': return text(k, '상품 상세 구매 제한 안내', { multiline: true })
      case 'soldOutLabel': return text(k, '품절 표시 글자', { hint: '품절 이미지가 없을 때 빨간 배지에 보여요.' })
      case 'soldOutImage': return image(k, '품절 이미지', '품절 상품 사진 위에 겹쳐 보여요. 투명 배경 PNG 추천.')
      case 'soldOutButton': return text(k, '품절 상품 버튼 문구')
      case 'aboutTitle': return text(k, 'ABOUT 큰 제목', { multiline: true })
      case 'aboutIntro': return text(k, 'ABOUT 소개 글', { multiline: true })
      case 'aboutStepsTitle': return text(k, '준비 과정 제목')
      case 'aboutSteps': return pairList(k, '준비 과정 카드', '카드 제목', '카드 내용')
      case 'aboutInfoTitle': return text(k, '행사 안내 제목')
      case 'aboutInfo': return pairList(k, '행사 안내 항목', '항목', '내용')
      case 'orderCompleteTitle': return text(k, '주문 완료 제목')
      case 'orderCompleteMessage': return text(k, '주문 완료 안내', { multiline: true })
      case 'footerTagline': return text(k, '푸터 소개 문구')
      case 'footerNote': return text(k, '푸터 오른쪽 안내')
      case 'recordsTitle': return text(k, '놀이기록 전시관 제목')
      case 'recordsDescription': return text(k, '놀이기록 전시관 설명', { multiline: true })
      case 'colors':
        return (
          <Field key={k} label="색상" hint="바꾸면 이 화면에 바로 미리 적용돼요. 저장해야 보호자 화면에도 반영돼요.">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {COLOR_LABELS.map((c) => (
                <label key={c.key} className="flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-line bg-white p-3 hover:border-ink">
                  <input type="color" className="h-10 w-12 cursor-pointer rounded-lg border-0 bg-transparent p-0" value={form.colors[c.key]}
                    onChange={(e) => set('colors', { ...form.colors, [c.key]: e.target.value })} />
                  <span>
                    <span className="block text-sm font-bold">{c.label}</span>
                    <span className="block text-xs text-ink-mute">{c.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </Field>
        )
      case 'fontScope':
        return (
          <Field key={k} label="글꼴 (박다현체)">
            <div className="grid gap-2 sm:grid-cols-3">
              {FONT_OPTIONS.map((o) => (
                <label key={o.value} className={cx('cursor-pointer rounded-2xl border-2 p-3', form.fontScope === o.value ? 'border-ink bg-sun' : 'border-line bg-white hover:border-ink')}>
                  <input type="radio" name="fontScope" className="sr-only" checked={form.fontScope === o.value} onChange={() => set('fontScope', o.value)} />
                  <span className="block font-bold">{o.label}</span>
                  <span className="block text-xs text-ink-soft">{o.desc}</span>
                </label>
              ))}
            </div>
          </Field>
        )
      default:
        return null
    }
  }

  const resetSection = (keys: K[]) => {
    if (!confirm('이 영역을 처음 기본값으로 되돌릴까요? (저장을 눌러야 반영돼요)')) return
    setForm((f) => (f ? { ...f, ...Object.fromEntries(keys.map((k) => [k, DEFAULT_SETTINGS[k]])) } : f))
  }

  const onSave = async () => {
    setMsg(null)
    const links = [...form.navItems, ...form.heroButtons, ...form.footerLinks].filter((l) => l.label.trim())
    const bad = links.find((l) => !/^(\/(?!\/)|https?:\/\/.+)/i.test(l.to.trim()))
    if (bad) {
      setMsg({ tone: 'error', text: `‘${bad.label}’이(가) 갈 다른 사이트 주소를 https:// 로 시작하게 적어 주세요.` })
      return
    }
    setSaving(true)
    try {
      await saveSiteSettings(form)
      // 교체 · 삭제된 이미지는 저장소에서도 정리
      const keep = new Set(allImages(form))
      const unused = allImages(initial).filter((p) => !keep.has(p))
      await removeImages(SITE_BUCKET, unused).catch(() => {})
      setInitial(form)
      site.reload()
      setMsg({ tone: 'success', text: '저장했어요. 보호자 화면에도 바로 반영돼요.' })
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl pb-28">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">사이트 설정</h1>
          <p className="mt-1 text-sm text-ink-soft">보호자가 보는 화면의 문구 · 이미지 · 색상 · 글꼴을 바꿀 수 있어요.</p>
        </div>
        <a href="/" target="_blank" rel="noreferrer" className="btn-ghost btn-sm">
          상점 열어 보기 ↗
        </a>
      </div>

      <nav className="mt-5 flex flex-wrap gap-2">
        {SECTIONS.map((s) => (
          <a key={s.id} href={`#set-${s.id}`} className="rounded-full bg-white px-3 py-1.5 text-sm font-bold text-ink-soft hover:text-ink">
            {s.title}
          </a>
        ))}
      </nav>

      {SECTIONS.map((s) => (
        <section key={s.id} id={`set-${s.id}`} className="card mt-5 scroll-mt-32 p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold">{s.title}</h2>
            <button type="button" className="text-xs font-bold text-ink-mute underline hover:text-ink" onClick={() => resetSection(s.keys)}>
              기본값으로
            </button>
          </div>
          <div className="mt-5 space-y-5">{s.keys.map(renderKey)}</div>
        </section>
      ))}

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0 flex-1 text-sm">
            {msg ? (
              <span className={msg.tone === 'error' ? 'font-bold text-berry' : 'font-bold text-leaf'}>{msg.text}</span>
            ) : dirty ? (
              <span className="font-bold">저장하지 않은 변경사항이 있어요.</span>
            ) : (
              <span className="text-ink-mute">변경사항 없음</span>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost btn-sm" disabled={!dirty || saving} onClick={() => (setForm(initial), setMsg(null))}>
              되돌리기
            </button>
            <button type="button" className="btn-primary btn-sm" disabled={!dirty || saving} onClick={onSave}>
              {saving ? '저장 중…' : '저장'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
