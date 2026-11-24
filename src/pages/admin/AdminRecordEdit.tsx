import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { adminGetRecord, adminSaveRecord, type RecordInput } from '../../lib/adminApi'
import { errorMessage } from '../../lib/errors'
import { RECORD_BUCKET, removeImages, useSignedUrls } from '../../lib/images'
import type { PlayRecord } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { ArrowLeft } from '../../components/Icons'
import { Toggle } from '../../components/Toggle'
import { Alert, ErrorBox, Loading } from '../../components/States'
import { ImageListEditor } from './ImageListEditor'

const today = () => new Date().toLocaleDateString('sv-SE') // YYYY-MM-DD

const EMPTY: RecordInput = {
  title: '',
  record_date: today(),
  cover_image: null,
  images: [],
  child_quotes: '',
  play_process: '',
  teacher_support: '',
  teacher_evaluation: '',
  is_published: false,
  sort_order: 0,
}

export default function AdminRecordEdit() {
  const { id } = useParams()
  const navigate = useNavigate()
  const existing = useAsync<PlayRecord | null>(() => (id ? adminGetRecord(id) : Promise.resolve(null)), [id])
  const [form, setForm] = useState<RecordInput>(EMPTY)
  const [consent, setConsent] = useState(false)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (existing.data) {
      const { id: _id, created_at: _c, ...rest } = existing.data
      void _id
      void _c
      setForm(rest)
      setConsent(rest.is_published)
    }
  }, [existing.data])

  const paths = useMemo(() => [form.cover_image, ...form.images].filter((p): p is string => !!p), [form.cover_image, form.images])
  const urls = useSignedUrls(paths)

  if (existing.loading) return <Loading />
  if (existing.error) return <ErrorBox error={existing.error} onRetry={existing.reload} />
  if (id && !existing.data) return <p className="py-16 text-center">기록을 찾을 수 없어요.</p>

  const set = <K extends keyof RecordInput>(k: K, v: RecordInput[K]) => setForm((f) => ({ ...f, [k]: v }))

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!form.title.trim()) return setErr('제목을 입력해 주세요.')
    if (form.is_published && !consent) return setErr('공개하려면 사진 공개 동의 확인란을 체크해 주세요.')
    setSaving(true)
    try {
      await adminSaveRecord({ ...form, title: form.title.trim() }, id)
      const before = existing.data ? [existing.data.cover_image, ...existing.data.images].filter((p): p is string => !!p) : []
      await removeImages(RECORD_BUCKET, before.filter((p) => !paths.includes(p)))
      navigate('/admin/records')
    } catch (e2) {
      setErr(errorMessage(e2))
      setSaving(false)
    }
  }

  const area = (k: 'child_quotes' | 'play_process' | 'teacher_support' | 'teacher_evaluation', label: string, hint?: string) => (
    <div>
      <label className="label" htmlFor={`r-${k}`}>
        {label}
      </label>
      <textarea id={`r-${k}`} className="field min-h-28" value={form[k]} onChange={(e) => set(k, e.target.value)} />
      {hint && <p className="mt-1 text-xs text-ink-mute">{hint}</p>}
    </div>
  )

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-3xl">
      <Link to="/admin/records" className="inline-flex items-center gap-1 text-sm font-bold text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> 기록 목록
      </Link>
      <h1 className="mt-3 font-display text-3xl">{id ? '놀이기록 수정' : '놀이기록 작성'}</h1>

      <div className="card mt-6 grid gap-5 p-6 sm:grid-cols-[1fr_12rem]">
        <div>
          <label className="label" htmlFor="r-title">
            제목 *
          </label>
          <input id="r-title" className="field" value={form.title} onChange={(e) => set('title', e.target.value)} maxLength={200} required />
        </div>
        <div>
          <label className="label" htmlFor="r-date">
            날짜
          </label>
          <input id="r-date" type="date" className="field" value={form.record_date} onChange={(e) => set('record_date', e.target.value)} required />
        </div>
      </div>

      <div className="card mt-4 space-y-5 p-6">
        <div>
          <span className="label">대표 사진</span>
          <div className="w-48">
          <ImageListEditor
            bucket={RECORD_BUCKET}
            folder="records"
            value={form.cover_image ? [form.cover_image] : []}
            onChange={(v) => set('cover_image', v[0] ?? null)}
            resolveUrl={(p) => urls[p]}
            max={1}
            hint="전시관 맨 위에 크게 보이는 사진이에요."
          />
          </div>
        </div>
        <div>
          <span className="label">추가 사진</span>
          <ImageListEditor bucket={RECORD_BUCKET} folder="records" value={form.images} onChange={(v) => set('images', v)} resolveUrl={(p) => urls[p]} max={20} hint="최대 20장." />
        </div>
      </div>

      <div className="card mt-4 space-y-5 p-6">
        {area('child_quotes', '유아의 발화', '한 줄에 한 마디씩 적으면 말풍선으로 보여요.')}
        {area('play_process', '놀이 과정')}
        {area('teacher_support', '교사의 지원')}
        {area('teacher_evaluation', '교사의 평가')}
      </div>

      <div className="card mt-4 space-y-4 p-6">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" className="mt-0.5 h-5 w-5 accent-ink" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span className="text-sm">
            <b>사진과 발화가 담긴 유아의 보호자에게 공개 동의를 받았습니다.</b>
            <br />
            <span className="text-ink-soft">동의받지 않은 사진은 올리지 말아 주세요.</span>
          </span>
        </label>
        <div className="flex items-center justify-between rounded-2xl bg-cream px-4 py-3">
          <span className="font-bold">전시관에 공개</span>
          <Toggle on={form.is_published} onChange={(v) => set('is_published', v)} label="공개" disabled={!consent && !form.is_published} />
        </div>
        <p className="text-xs text-ink-mute">비공개 기록의 사진은 주소(URL)를 알아도 열리지 않도록 보호돼요.</p>
      </div>

      {err && (
        <div className="mt-4">
          <Alert>{err}</Alert>
        </div>
      )}
      <div className="mt-6 flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={saving}>
          {saving ? '저장 중…' : '저장'}
        </button>
        <Link to="/admin/records" className="btn-ghost">
          취소
        </Link>
      </div>
    </form>
  )
}
