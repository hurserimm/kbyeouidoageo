import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminDeleteRecord, adminListRecords, adminSaveRecord } from '../../lib/adminApi'
import { errorMessage } from '../../lib/errors'
import { dateOnly } from '../../lib/format'
import { RECORD_BUCKET, removeImages, useSignedUrls } from '../../lib/images'
import type { PlayRecord } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { PLAY_RECORDS_PATH } from '../../lib/config'
import { Toggle } from '../../components/Toggle'
import { Alert, ErrorBox, Loading } from '../../components/States'

export default function AdminRecords() {
  const { data, loading, error, reload } = useAsync(adminListRecords)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const list = data ?? []
  const urls = useSignedUrls(list.map((r) => r.cover_image).filter((p): p is string => !!p))

  if (loading && !data) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />

  const togglePublish = async (r: PlayRecord, v: boolean) => {
    if (v && !confirm('사진 속 유아의 보호자에게 공개 동의를 받은 기록인가요?')) return
    try {
      const { id: _id, created_at: _c, ...rest } = r
      void _id
      void _c
      await adminSaveRecord({ ...rest, is_published: v }, r.id)
      reload()
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    }
  }

  const remove = async (r: PlayRecord) => {
    if (!confirm(`‘${r.title}’ 기록과 사진을 삭제할까요? 되돌릴 수 없어요.`)) return
    try {
      await adminDeleteRecord(r.id)
      await removeImages(RECORD_BUCKET, [r.cover_image, ...r.images].filter((p): p is string => !!p))
      reload()
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">아거반 놀이기록</h1>
          <p className="mt-1 text-sm text-ink-soft">
            공개한 기록만{' '}
            <a href={PLAY_RECORDS_PATH} target="_blank" rel="noreferrer" className="font-bold underline">
              숨겨진 전시관
            </a>
            에 보여요. (홈 로고 3번 클릭)
          </p>
        </div>
        <Link to="/admin/records/new" className="btn-primary btn-sm">
          + 기록 작성
        </Link>
      </div>
      {msg && (
        <div className="mt-4">
          <Alert tone={msg.tone}>{msg.text}</Alert>
        </div>
      )}
      <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((r) => (
          <li key={r.id} className="overflow-hidden rounded-3xl border border-line bg-white">
            <Link to={`/admin/records/${r.id}`} className="block aspect-[4/3] bg-cream">
              {r.cover_image && urls[r.cover_image] && <img src={urls[r.cover_image]} alt="" className="h-full w-full object-contain" />}
            </Link>
            <div className="p-4">
              <p className="text-xs text-ink-mute">{dateOnly(r.record_date)}</p>
              <Link to={`/admin/records/${r.id}`} className="font-bold hover:underline">
                {r.title}
              </Link>
              <div className="mt-3 flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Toggle on={r.is_published} onChange={(v) => togglePublish(r, v)} label={`${r.title} 공개`} />
                  {r.is_published ? '공개' : '비공개'}
                </span>
                <button type="button" className="text-sm font-bold text-berry underline" onClick={() => remove(r)}>
                  삭제
                </button>
              </div>
            </div>
          </li>
        ))}
        {list.length === 0 && <li className="col-span-full py-12 text-center text-ink-soft">아직 기록이 없어요.</li>}
      </ul>
    </div>
  )
}
