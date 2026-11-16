import { useState, type FormEvent } from 'react'
import { adminCreateCategory, adminDeleteCategory, adminUpdateCategory } from '../../lib/adminApi'
import { fetchCategories } from '../../lib/api'
import { errorMessage } from '../../lib/errors'
import type { Category } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { Alert, ErrorBox, Loading } from '../../components/States'

export default function AdminCategories() {
  const { data, loading, error, reload } = useAsync(fetchCategories)
  const [name, setName] = useState('')
  const [err, setErr] = useState<string | null>(null)

  if (loading && !data) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const list = data ?? []

  const run = async (fn: () => Promise<unknown>) => {
    setErr(null)
    try {
      await fn()
      reload()
    } catch (e) {
      const m = errorMessage(e)
      setErr(/duplicate|unique/i.test(m) ? '같은 이름의 카테고리가 이미 있어요.' : m)
    }
  }

  const onAdd = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    run(async () => {
      await adminCreateCategory(name.trim(), (list.at(-1)?.sort_order ?? 0) + 1)
      setName('')
    })
  }

  const rename = (c: Category) => {
    const next = prompt('카테고리 이름', c.name)?.trim()
    if (next && next !== c.name) run(() => adminUpdateCategory(c.id, { name: next }))
  }

  const move = (i: number, d: number) => {
    const a = list[i]
    const b = list[i + d]
    if (!a || !b) return
    run(async () => {
      await adminUpdateCategory(a.id, { sort_order: b.sort_order === a.sort_order ? a.sort_order + d : b.sort_order })
      await adminUpdateCategory(b.id, { sort_order: a.sort_order })
    })
  }

  const remove = (c: Category) => {
    if (confirm(`‘${c.name}’ 카테고리를 삭제할까요? 이 카테고리의 상품은 ‘카테고리 없음’이 돼요.`)) run(() => adminDeleteCategory(c.id))
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl">카테고리</h1>
      <form onSubmit={onAdd} className="mt-5 flex gap-2">
        <input className="field" placeholder="새 카테고리 이름" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} aria-label="새 카테고리 이름" />
        <button className="btn-primary shrink-0" disabled={!name.trim()}>
          추가
        </button>
      </form>
      {err && (
        <div className="mt-3">
          <Alert>{err}</Alert>
        </div>
      )}
      <ul className="mt-5 divide-y divide-line rounded-3xl border border-line bg-white">
        {list.map((c, i) => (
          <li key={c.id} className="flex items-center justify-between gap-2 px-5 py-3">
            <span className="font-bold">{c.name}</span>
            <span className="flex items-center gap-1 text-sm">
              <button type="button" className="rounded-full px-2 py-1 hover:bg-cream disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="위로">
                ↑
              </button>
              <button type="button" className="rounded-full px-2 py-1 hover:bg-cream disabled:opacity-30" disabled={i === list.length - 1} onClick={() => move(i, 1)} aria-label="아래로">
                ↓
              </button>
              <button type="button" className="ml-2 font-bold underline" onClick={() => rename(c)}>
                이름 변경
              </button>
              <button type="button" className="ml-2 font-bold text-berry underline" onClick={() => remove(c)}>
                삭제
              </button>
            </span>
          </li>
        ))}
        {list.length === 0 && <li className="py-10 text-center text-ink-soft">카테고리가 없어요.</li>}
      </ul>
    </div>
  )
}
