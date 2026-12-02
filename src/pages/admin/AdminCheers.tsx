import { useMemo, useState } from 'react'
import { adminDeleteCheer, adminListCheers, adminSetCheersPublished, type Cheer } from '../../lib/cheers'
import { errorMessage } from '../../lib/errors'
import { cx, dateTime } from '../../lib/format'
import { useAsync } from '../../lib/useAsync'
import { Toggle } from '../../components/Toggle'
import { Alert, ErrorBox, Loading } from '../../components/States'
import { SqlMissing } from './ListControls'

type Filter = 'all' | 'hidden' | 'published'

export default function AdminCheers() {
  const { data, loading, error, reload, setData } = useAsync(adminListCheers)
  const [filter, setFilter] = useState<Filter>('hidden')
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const list = useMemo(() => data ?? [], [data])
  const shown = list.filter((c) => (filter === 'all' ? true : filter === 'published' ? c.is_published : !c.is_published))
  const hiddenCount = list.filter((c) => !c.is_published).length

  if (loading && !data) return <Loading />
  if (error)
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl">응원의 말</h1>
        <div className="mt-6">
          <SqlMissing what="응원의 말" file="20261202000000_cheers.sql" />
        </div>
        <ErrorBox error={error} onRetry={reload} />
      </div>
    )

  const setPublished = async (items: Cheer[], v: boolean) => {
    if (items.length === 0) return
    setBusy(true)
    setMsg(null)
    try {
      await adminSetCheersPublished(
        items.map((c) => c.id),
        v,
      )
      // 화면 즉시 반영
      setData(list.map((c) => (items.some((x) => x.id === c.id) ? { ...c, is_published: v } : c)))
      if (items.length > 1) setMsg({ tone: 'success', text: `${items.length}개를 ${v ? '공개' : '비공개로'} 했어요.` })
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  const remove = async (c: Cheer) => {
    if (!confirm(`‘${c.nickname}’님의 응원을 삭제할까요? 되돌릴 수 없어요.`)) return
    setMsg(null)
    try {
      await adminDeleteCheer(c.id)
      setData(list.filter((x) => x.id !== c.id))
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    }
  }

  const tab = (f: Filter, label: string) => (
    <button
      type="button"
      onClick={() => setFilter(f)}
      className={cx('rounded-full border-2 px-4 py-1.5 text-sm font-bold', filter === f ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink')}
    >
      {label}
    </button>
  )

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">응원의 말</h1>
          <p className="mt-1 text-sm text-ink-soft">
            보호자가 주문할 때 닉네임으로 남긴 글이에요. <b>공개</b>를 켠 글만 응원 게시판(/cheers)과 홈 화면에 보여요. 어느 가정의 글인지는 관리자에게도 표시되지 않아요.
          </p>
        </div>
        <div className="flex gap-2">
          <a href="/cheers" target="_blank" rel="noreferrer" className="btn-ghost btn-sm whitespace-nowrap">
            게시판 보기 ↗
          </a>
          <button type="button" className="btn-ghost btn-sm whitespace-nowrap" onClick={() => (setMsg(null), reload())} disabled={loading}>
            새로고침
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        {tab('hidden', `확인 전 (비공개) ${hiddenCount}`)}
        {tab('published', `공개 ${list.length - hiddenCount}`)}
        {tab('all', `전체 ${list.length}`)}
        {filter === 'hidden' && shown.length > 1 && (
          <button
            type="button"
            className="btn-primary btn-sm ml-auto"
            disabled={busy}
            onClick={() => confirm(`보이는 응원 ${shown.length}개를 모두 공개할까요?`) && setPublished(shown, true)}
          >
            보이는 글 모두 공개
          </button>
        )}
      </div>

      {msg && (
        <div className="mt-4">
          <Alert tone={msg.tone}>{msg.text}</Alert>
        </div>
      )}

      <ul className="mt-4 space-y-3">
        {shown.map((c) => (
          <li key={c.id} className={cx('flex gap-4 rounded-3xl border border-line p-5', c.is_published ? 'bg-white' : 'bg-cream')}>
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-line text-lg leading-relaxed">{c.message}</p>
              <p className="mt-2 text-sm text-ink-soft">
                <b>{c.nickname}</b> · {dateTime(c.created_at)}
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-3">
              <label className="flex items-center gap-2 text-sm font-bold">
                {c.is_published ? '공개' : '비공개'}
                <Toggle on={c.is_published} label={`${c.nickname} 응원 공개`} onChange={(v) => setPublished([c], v)} />
              </label>
              <button type="button" className="text-sm font-bold text-berry underline" onClick={() => remove(c)}>
                삭제
              </button>
            </div>
          </li>
        ))}
        {shown.length === 0 && (
          <li className="rounded-3xl border border-line bg-white py-12 text-center text-ink-soft">
            {filter === 'hidden' ? '확인할 새 응원이 없어요.' : '응원이 없어요.'}
          </li>
        )}
      </ul>
    </div>
  )
}
