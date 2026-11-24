import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { adminBulkSetLimit, adminDeleteProduct, adminListProducts, adminPatchProduct, type ProductQuickPatch } from '../../lib/adminApi'
import { fetchCategories } from '../../lib/api'
import { errorMessage } from '../../lib/errors'
import { cx } from '../../lib/format'
import { removeImages, PRODUCT_BUCKET } from '../../lib/images'
import { Toggle } from '../../components/Toggle'
import { remainingStock, type Product } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { ProductImage } from '../../components/ProductImage'
import { Alert, ErrorBox, Loading } from '../../components/States'

/** 표 안에서 바로 고치는 숫자 칸: Enter 또는 칸을 벗어나면 저장 */
function InlineNumber({
  value,
  min,
  max,
  label,
  onSave,
}: {
  value: number
  min: number
  max: number
  label: string
  onSave: (n: number) => Promise<boolean>
}) {
  const [draft, setDraft] = useState(String(value))
  const [state, setState] = useState<'idle' | 'saving' | 'ok' | 'error'>('idle')
  const [prev, setPrev] = useState(value)
  if (prev !== value) {
    // 서버 값이 바뀌면(새로고침 등) 입력칸도 맞춤
    setPrev(value)
    setDraft(String(value))
  }

  const commit = async () => {
    const n = Math.floor(Number(draft))
    if (draft.trim() === '' || !Number.isFinite(n) || n < min || n > max) {
      setDraft(String(value))
      setState('error')
      return
    }
    if (n === value) return
    setState('saving')
    const ok = await onSave(n)
    setState(ok ? 'ok' : 'error')
    if (!ok) setDraft(String(value))
    if (ok) setTimeout(() => setState('idle'), 1200)
  }

  return (
    <input
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      aria-label={label}
      value={draft}
      disabled={state === 'saving'}
      onChange={(e) => {
        setDraft(e.target.value)
        setState('idle')
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
        if (e.key === 'Escape') {
          setDraft(String(value))
          ;(e.target as HTMLInputElement).blur()
        }
      }}
      className={cx(
        'w-20 rounded-xl border-2 bg-white px-2 py-1.5 text-right font-bold tabular-nums transition focus:outline-none',
        state === 'ok' ? 'border-leaf' : state === 'error' ? 'border-berry' : 'border-line focus:border-ink',
      )}
    />
  )
}

export default function AdminProducts() {
  const { data, loading, error, reload, setData } = useAsync(adminListProducts)
  const cats = useAsync(fetchCategories)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const [bulk, setBulk] = useState('1')
  const [bulkBusy, setBulkBusy] = useState(false)

  if (loading && !data) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const list = data ?? []

  const patch = async (p: Product, change: ProductQuickPatch): Promise<boolean> => {
    setData(list.map((x) => (x.id === p.id ? { ...x, ...change } : x)))
    try {
      await adminPatchProduct(p.id, change)
      setMsg(null)
      return true
    } catch (e) {
      setMsg({ tone: 'error', text: `‘${p.name}’: ${errorMessage(e)}` })
      reload()
      return false
    }
  }

  const onBulk = async (e: FormEvent) => {
    e.preventDefault()
    const n = Math.floor(Number(bulk))
    if (!(n >= 1 && n <= 99)) return setMsg({ tone: 'error', text: '1~99 사이 숫자를 입력해 주세요.' })
    if (!confirm(`모든 상품(${list.length}개)의 1인 구매 제한을 ${n}개로 바꿀까요?\n이미 주문된 내역은 그대로이고, 앞으로의 주문부터 적용돼요.`)) return
    setBulkBusy(true)
    try {
      await adminBulkSetLimit(
        list.map((p) => p.id),
        n,
      )
      setMsg({ tone: 'success', text: `모든 상품의 1인 제한을 ${n}개로 바꿨어요.` })
      reload()
    } catch (e2) {
      setMsg({ tone: 'error', text: errorMessage(e2) })
    } finally {
      setBulkBusy(false)
    }
  }

  const remove = async (p: Product) => {
    if (!confirm(`‘${p.name}’ 상품을 삭제할까요? 되돌릴 수 없어요.`)) return
    try {
      await adminDeleteProduct(p.id)
      await removeImages(PRODUCT_BUCKET, [...p.images, ...p.detail_images])
      setMsg({ tone: 'success', text: `‘${p.name}’ 삭제됨` })
      reload()
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">상품 관리</h1>
          <p className="mt-1 text-sm text-ink-soft">총 {list.length}개 · 공개 {list.filter((p) => p.is_published).length}개</p>
        </div>
        <Link to="/admin/products/new" className="btn-primary btn-sm">
          + 상품 등록
        </Link>
      </div>

      <form onSubmit={onBulk} className="mt-5 flex flex-wrap items-center gap-2 rounded-3xl bg-white p-4 text-sm">
        <span className="font-bold">모든 상품 1인 제한</span>
        <input
          type="number"
          min={1}
          max={99}
          value={bulk}
          onChange={(e) => setBulk(e.target.value)}
          className="w-20 rounded-xl border-2 border-line px-2 py-1.5 text-right font-bold focus:border-ink focus:outline-none"
          aria-label="모든 상품 1인 제한 수량"
        />
        <span>개로</span>
        <button className="btn-ghost btn-sm" disabled={bulkBusy || list.length === 0}>
          {bulkBusy ? '바꾸는 중…' : '한 번에 바꾸기'}
        </button>
        <span className="w-full text-xs text-ink-mute sm:ml-auto sm:w-auto">
          표의 <b>총 재고</b> · <b>1인 제한</b> 칸은 숫자를 고치고 Enter를 누르면 바로 저장돼요.
        </span>
      </form>

      {msg && (
        <div className="mt-4">
          <Alert tone={msg.tone}>{msg.text}</Alert>
        </div>
      )}

      <div className="mt-4 overflow-x-auto rounded-3xl border border-line bg-white">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-cream text-left text-xs text-ink-soft">
            <tr>
              <th className="px-4 py-3">상품</th>
              <th className="px-3 py-3">카테고리</th>
              <th className="px-3 py-3 text-right">주문됨</th>
              <th className="px-3 py-3 text-right">총 재고</th>
              <th className="px-3 py-3 text-right">1인 제한</th>
              <th className="px-3 py-3 text-center">공개</th>
              <th className="px-3 py-3 text-center">추천</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3">
                  <Link to={`/admin/products/${p.id}`} className="flex items-center gap-3 font-bold hover:underline">
                    <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-line bg-white">
                      <ProductImage path={p.images[0]} name={p.name} />
                    </span>
                    <span>
                      {p.name}
                      {p.options.length > 0 && <span className="block text-xs font-semibold text-ink-mute">옵션 {p.options.map((o) => o.name).join(' · ')}</span>}
                    </span>
                  </Link>
                </td>
                <td className="px-3 py-3 text-ink-soft">{cats.data?.find((c) => c.id === p.category_id)?.name ?? '-'}</td>
                <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums">
                  {p.sold_count}
                  {remainingStock(p) === 0 && <span className="badge ml-2 bg-berry text-white">품절</span>}
                </td>
                <td className="px-3 py-3 text-right">
                  {p.options.length > 0 ? (
                    <Link to={`/admin/products/${p.id}`} className="whitespace-nowrap font-bold tabular-nums underline decoration-line underline-offset-4" title="옵션별 재고는 수정 화면에서 바꿔요">
                      {p.stock_total} <span className="text-xs font-semibold text-ink-mute">(옵션별)</span>
                    </Link>
                  ) : (
                    <InlineNumber value={p.stock_total} min={p.sold_count} max={100000} label={`${p.name} 총 재고`} onSave={(n) => patch(p, { stock_total: n })} />
                  )}
                </td>
                <td className="px-3 py-3 text-right">
                  <InlineNumber value={p.max_per_child} min={1} max={99} label={`${p.name} 1인 제한`} onSave={(n) => patch(p, { max_per_child: n })} />
                </td>
                <td className="px-3 py-3 text-center">
                  <Toggle on={p.is_published} label={`${p.name} 공개`} onChange={(v) => patch(p, { is_published: v })} />
                </td>
                <td className="px-3 py-3 text-center">
                  <Toggle on={p.is_featured} label={`${p.name} 추천`} onChange={(v) => patch(p, { is_featured: v })} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <Link to={`/admin/products/${p.id}`} className="font-bold underline">
                    수정
                  </Link>
                  <button type="button" className="ml-3 font-bold text-berry underline" onClick={() => remove(p)}>
                    삭제
                  </button>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={8} className="py-12 text-center text-ink-soft">
                  등록된 상품이 없어요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
