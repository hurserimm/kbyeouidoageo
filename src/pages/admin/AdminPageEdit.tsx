import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { errorMessage } from '../../lib/errors'
import { SITE_BUCKET, removeImages, siteImageUrl } from '../../lib/images'
import {
  BLOCK_LABEL,
  SLUG_RE,
  adminGetPage,
  adminListPages,
  adminSavePage,
  pageImages,
  pagePath,
  type ButtonStyle,
  type CustomPage,
  type PageBlock,
  type PageInput,
} from '../../lib/pages'
import { useAsync } from '../../lib/useAsync'
import { ArrowLeft } from '../../components/Icons'
import { Alert, ErrorBox, Loading } from '../../components/States'
import { Toggle } from '../../components/Toggle'
import { BlockView } from '../CustomPage'
import { ImageListEditor } from './ImageListEditor'
import { LinkPicker, STYLE_LABEL } from './LinkEditors'

const randomSlug = () => `page-${Math.random().toString(36).slice(2, 6)}`

const NEW_BLOCK: Record<PageBlock['type'], () => PageBlock> = {
  heading: () => ({ type: 'heading', text: '' }),
  text: () => ({ type: 'text', text: '' }),
  image: () => ({ type: 'image', image: null, caption: '' }),
  button: () => ({ type: 'button', label: '', to: '/market', style: 'primary' }),
}

const btnCls = 'rounded-full px-2 py-1 text-sm hover:bg-cream disabled:opacity-30'

export default function AdminPageEdit() {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  const existing = useAsync<CustomPage | null>(() => (id ? adminGetPage(id) : Promise.resolve(null)), [id])
  const allPages = useAsync(() => adminListPages().catch(() => [] as CustomPage[]))
  const [form, setForm] = useState<PageInput>(() => ({ slug: randomSlug(), title: '', blocks: [], is_published: false, sort_order: 0 }))
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [preview, setPreview] = useState(false)

  useEffect(() => {
    if (existing.data) {
      const { slug, title, blocks, is_published, sort_order } = existing.data
      setForm({ slug, title, blocks, is_published, sort_order })
    }
  }, [existing.data])

  if (existing.loading) return <Loading />
  if (existing.error) return <ErrorBox error={existing.error} onRetry={existing.reload} />
  if (!isNew && !existing.data) return <p className="py-16 text-center">페이지를 찾을 수 없어요.</p>

  const set = <K extends keyof PageInput>(k: K, v: PageInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const blocks = form.blocks
  const setBlocks = (next: PageBlock[]) => set('blocks', next)
  const changeBlock = (i: number, patch: Partial<PageBlock>) => setBlocks(blocks.map((b, j) => (j === i ? ({ ...b, ...patch } as PageBlock) : b)))
  const moveBlock = (i: number, d: number) => {
    const n = [...blocks]
    ;[n[i], n[i + d]] = [n[i + d], n[i]]
    setBlocks(n)
  }
  const otherPages = (allPages.data ?? []).filter((p) => p.id !== id)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    const slug = form.slug.trim().toLowerCase()
    if (!form.title.trim()) return setErr('페이지 제목을 입력해 주세요.')
    if (!SLUG_RE.test(slug) || slug.length > 40) return setErr('페이지 주소는 영어 소문자 · 숫자 · - 만 쓸 수 있어요. (예: our-works)')
    const badLink = blocks.find((b) => b.type === 'button' && b.label.trim() && !/^(\/(?!\/)|https?:\/\/.+)/i.test(b.to.trim()))
    if (badLink) return setErr('버튼이 갈 곳(다른 사이트 주소)을 https:// 로 시작하게 적어 주세요.')
    if (form.is_published && pageImages(blocks).length > 0 && !(existing.data?.is_published ?? false)) {
      if (!confirm('사진 속 유아의 보호자에게 공개 동의를 받았나요? 공개하면 누구나 볼 수 있어요.')) return
    }
    setSaving(true)
    try {
      const saved = await adminSavePage({ ...form, slug, title: form.title.trim() }, id)
      const keep = new Set(pageImages(form.blocks))
      await removeImages(SITE_BUCKET, pageImages(existing.data?.blocks ?? []).filter((p) => !keep.has(p))).catch(() => {})
      if (isNew) navigate(`/admin/pages/${saved.id}`, { replace: true, state: { saved: true } })
      else existing.reload()
      setErr(null)
      alert(`저장했어요.${saved.is_published ? `\n주소: ${pagePath(saved.slug)}` : '\n(비공개 상태라 보호자에게는 아직 안 보여요)'}`)
    } catch (e2) {
      setErr(errorMessage(e2))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-3xl pb-10">
      <Link to="/admin/pages" className="inline-flex items-center gap-1 text-sm font-bold text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> 페이지 목록
      </Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-display text-3xl">{isNew ? '새 페이지' : '페이지 수정'}</h1>
        <button type="button" className="btn-ghost btn-sm" onClick={() => setPreview((v) => !v)}>
          {preview ? '편집으로 돌아가기' : '미리 보기'}
        </button>
      </div>

      {preview ? (
        <div className="card mt-6 p-6 sm:p-10">
          <h1 className="font-display text-4xl leading-tight">{form.title || '(제목 없음)'}</h1>
          <div className="mt-8 space-y-6">
            {blocks.length === 0 && <p className="text-ink-mute">아직 블록이 없어요.</p>}
            {blocks.map((b, i) => (
              <BlockView key={i} block={b} />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="card mt-6 grid gap-5 p-6 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="pg-title">
                페이지 제목 *
              </label>
              <input id="pg-title" className="field" value={form.title} maxLength={100} placeholder="예) 아거반 작품 소개" onChange={(e) => set('title', e.target.value)} />
            </div>
            <div>
              <label className="label" htmlFor="pg-slug">
                주소 *
              </label>
              <div className="flex items-center gap-1">
                <span className="shrink-0 font-mono text-sm text-ink-mute">/p/</span>
                <input id="pg-slug" className="field font-mono" value={form.slug} maxLength={40} onChange={(e) => set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} />
              </div>
              <p className="mt-1 text-xs text-ink-mute">영어 소문자 · 숫자 · - 만 써요. 예) our-works</p>
            </div>
            <div className="flex items-center justify-between self-end rounded-2xl bg-cream px-4 py-3">
              <span className="font-bold">보호자에게 공개</span>
              <Toggle on={form.is_published} onChange={(v) => set('is_published', v)} label="공개" />
            </div>
          </div>

          <h2 className="mt-8 text-lg font-extrabold">내용</h2>
          <p className="text-sm text-ink-soft">아래 버튼으로 제목 · 글 · 사진 · 버튼을 추가하고, ↑↓로 순서를 바꿔요.</p>

          <div className="mt-4 space-y-3">
            {blocks.map((b, i) => (
              <div key={i} className="card p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="badge bg-ink text-white">
                    {i + 1}. {BLOCK_LABEL[b.type]}
                  </span>
                  <div className="flex gap-1">
                    <button type="button" className={btnCls} disabled={i === 0} aria-label={`${i + 1}번 블록 위로`} onClick={() => moveBlock(i, -1)}>
                      ↑
                    </button>
                    <button type="button" className={btnCls} disabled={i === blocks.length - 1} aria-label={`${i + 1}번 블록 아래로`} onClick={() => moveBlock(i, 1)}>
                      ↓
                    </button>
                    <button type="button" className={`${btnCls} text-berry`} aria-label={`${i + 1}번 블록 삭제`} onClick={() => setBlocks(blocks.filter((_, j) => j !== i))}>
                      ✕
                    </button>
                  </div>
                </div>

                {b.type === 'heading' && (
                  <input className="field text-lg font-bold" placeholder="제목" aria-label={`${i + 1}번 제목`} value={b.text} maxLength={200} onChange={(e) => changeBlock(i, { text: e.target.value })} />
                )}
                {b.type === 'text' && (
                  <textarea className="field min-h-28" placeholder="글 (줄바꿈한 대로 보여요)" aria-label={`${i + 1}번 글`} value={b.text} maxLength={5000} onChange={(e) => changeBlock(i, { text: e.target.value })} />
                )}
                {b.type === 'image' && (
                  <div className="flex flex-wrap gap-3">
                    <div className="w-40">
                      <ImageListEditor bucket={SITE_BUCKET} folder="pages" value={b.image ? [b.image] : []} onChange={(v) => changeBlock(i, { image: v[0] ?? null })} resolveUrl={siteImageUrl} max={1} compact />
                    </div>
                    <div className="min-w-48 flex-1">
                      <input className="field" placeholder="사진 설명 (선택)" aria-label={`${i + 1}번 사진 설명`} value={b.caption} maxLength={200} onChange={(e) => changeBlock(i, { caption: e.target.value })} />
                      <p className="mt-1 text-xs text-ink-mute">사진은 잘리지 않고 올린 비율 그대로 보여요.</p>
                    </div>
                  </div>
                )}
                {b.type === 'button' && (
                  <div className="grid gap-2 sm:grid-cols-[1fr_1.3fr_8rem]">
                    <input className="field py-2 text-sm" placeholder="버튼 글자" aria-label={`${i + 1}번 버튼 글자`} value={b.label} maxLength={40} onChange={(e) => changeBlock(i, { label: e.target.value })} />
                    <LinkPicker value={b.to} onChange={(to) => changeBlock(i, { to })} pages={otherPages} label={`${i + 1}번 버튼`} />
                    <select className="field py-2 text-sm" aria-label={`${i + 1}번 버튼 모양`} value={b.style} onChange={(e) => changeBlock(i, { style: e.target.value as ButtonStyle })}>
                      {(Object.keys(STYLE_LABEL) as ButtonStyle[]).map((s) => (
                        <option key={s} value={s}>
                          {STYLE_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {(Object.keys(NEW_BLOCK) as PageBlock['type'][]).map((t) => (
              <button
                key={t}
                type="button"
                disabled={blocks.length >= 60}
                className="rounded-2xl border-2 border-dashed border-line bg-white px-4 py-2 text-sm font-bold text-ink-soft hover:border-ink hover:text-ink"
                onClick={() => setBlocks([...blocks, NEW_BLOCK[t]()])}
              >
                + {BLOCK_LABEL[t]}
              </button>
            ))}
          </div>
        </>
      )}

      {err && (
        <div className="mt-4">
          <Alert>{err}</Alert>
        </div>
      )}
      <div className="mt-6 flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={saving}>
          {saving ? '저장 중…' : '저장'}
        </button>
        <Link to="/admin/pages" className="btn-ghost">
          목록으로
        </Link>
      </div>
      <p className="mt-3 text-xs text-ink-mute">저장한 뒤 사이트 설정 → 메뉴 · 버튼에서 이 페이지를 메뉴나 버튼으로 연결할 수 있어요.</p>
    </form>
  )
}
