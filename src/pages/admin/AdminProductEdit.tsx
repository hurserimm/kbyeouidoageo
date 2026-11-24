import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { adminGetProduct, adminSaveProduct, adminSaveProductOptions, type ProductInput } from '../../lib/adminApi'
import { fetchCategories } from '../../lib/api'
import { errorMessage } from '../../lib/errors'
import { PRODUCT_BUCKET, productImageUrl, removeImages } from '../../lib/images'
import type { Product } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { ArrowLeft } from '../../components/Icons'
import { Alert, ErrorBox, Loading } from '../../components/States'
import { ImageListEditor } from './ImageListEditor'
import { Toggle } from '../../components/Toggle'

const EMPTY: ProductInput = {
  category_id: null,
  name: '',
  description: '',
  price: 0,
  stock_total: 10,
  max_per_child: 1,
  images: [],
  detail_images: [],
  is_published: false,
  is_featured: false,
  sort_order: 0,
}

/** 화면에서 고치는 옵션 한 줄 (id 가 없으면 새 옵션) */
interface OptionDraft {
  id?: string
  name: string
  stock_total: number
  sold_count: number
}

export default function AdminProductEdit() {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  const cats = useAsync(fetchCategories)
  const existing = useAsync<Product | null>(() => (id ? adminGetProduct(id) : Promise.resolve(null)), [id])
  const [form, setForm] = useState<ProductInput>(EMPTY)
  const [options, setOptions] = useState<OptionDraft[]>([])
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (existing.data) {
      const { category_id, name, description, price, stock_total, max_per_child, images, detail_images, is_published, is_featured, sort_order } = existing.data
      setForm({ category_id, name, description, price, stock_total, max_per_child, images, detail_images, is_published, is_featured, sort_order })
      setOptions(existing.data.options.map((o) => ({ id: o.id, name: o.name, stock_total: o.stock_total, sold_count: o.sold_count })))
    }
  }, [existing.data])

  if (existing.loading) return <Loading />
  if (existing.error) return <ErrorBox error={existing.error} onRetry={existing.reload} />
  if (!isNew && !existing.data) return <p className="py-16 text-center">상품을 찾을 수 없어요.</p>

  const sold = existing.data?.sold_count ?? 0
  const hasOptions = options.length > 0
  // 옵션 상품: 총 재고 = 이미 주문된 수량 + 옵션별 남은 수량 합 (저장할 때 서버가 같은 방식으로 계산)
  const optionSold = options.reduce((s, o) => s + o.sold_count, 0)
  const optionStockTotal = sold - optionSold + options.reduce((s, o) => s + o.stock_total, 0)
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const num = (v: string) => (v === '' ? 0 : Math.max(0, Math.floor(Number(v))))
  const changeOption = (i: number, patch: Partial<OptionDraft>) => setOptions((list) => list.map((o, j) => (j === i ? { ...o, ...patch } : o)))
  const moveOption = (i: number, d: number) =>
    setOptions((list) => {
      const n = [...list]
      ;[n[i], n[i + d]] = [n[i + d], n[i]]
      return n
    })

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!form.name.trim()) return setErr('상품명을 입력해 주세요.')
    if (!hasOptions && form.stock_total < sold) return setErr(`이미 ${sold}개가 주문되어 총 재고를 ${sold}개보다 적게 할 수 없어요.`)
    if (form.max_per_child < 1) return setErr('1인 구매 제한은 1개 이상이어야 해요.')
    const names = options.map((o) => o.name.trim())
    if (names.some((n) => !n)) return setErr('옵션 이름을 모두 적어 주세요. 필요 없는 옵션은 ✕로 지워 주세요.')
    if (new Set(names.map((n) => n.toLowerCase())).size !== names.length) return setErr('같은 이름의 옵션이 있어요.')
    const low = options.find((o) => o.stock_total < o.sold_count)
    if (low) return setErr(`옵션 ‘${low.name}’은(는) 이미 ${low.sold_count}개 주문되어 그보다 적게 할 수 없어요.`)

    setSaving(true)
    let savedId: string | undefined
    try {
      // 옵션 상품의 총 재고는 옵션 저장 시 자동 계산되므로 보내지 않음
      const { stock_total, ...rest } = form
      const input = hasOptions ? (isNew ? { ...rest, stock_total: 0 } : rest) : { ...rest, stock_total }
      const saved = await adminSaveProduct({ ...input, name: form.name.trim() }, id)
      savedId = saved.id
      const hadOptions = (existing.data?.options.length ?? 0) > 0
      if (hasOptions || hadOptions) {
        await adminSaveProductOptions(
          saved.id,
          options.map((o) => ({ ...(o.id ? { id: o.id } : {}), name: o.name.trim(), stock_total: o.stock_total })),
        )
        // 옵션을 모두 지운 경우: 화면의 총 재고로 맞춤
        if (!hasOptions && hadOptions) await adminSaveProduct({ stock_total }, saved.id)
      }
      const before = [...(existing.data?.images ?? []), ...(existing.data?.detail_images ?? [])]
      const keep = new Set([...form.images, ...form.detail_images])
      await removeImages(PRODUCT_BUCKET, before.filter((p) => !keep.has(p)))
      navigate('/admin/products')
    } catch (e2) {
      setSaving(false)
      // 새 상품이 저장된 뒤 옵션에서 실패하면, 같은 상품이 두 번 생기지 않게 수정 화면으로 이동
      if (isNew && savedId) {
        alert(`상품은 저장했지만 옵션을 저장하지 못했어요.\n${errorMessage(e2)}\n\n수정 화면에서 옵션을 다시 확인해 주세요.`)
        navigate(`/admin/products/${savedId}`, { replace: true })
        return
      }
      setErr(errorMessage(e2))
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-3xl">
      <Link to="/admin/products" className="inline-flex items-center gap-1 text-sm font-bold text-ink-soft hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> 상품 목록
      </Link>
      <h1 className="mt-3 font-display text-3xl">{isNew ? '상품 등록' : '상품 수정'}</h1>

      <div className="card mt-6 space-y-5 p-6">
        <div>
          <label className="label" htmlFor="p-name">
            상품명 *
          </label>
          <input id="p-name" className="field" value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={100} required />
        </div>
        <div>
          <label className="label" htmlFor="p-cat">
            카테고리
          </label>
          <select id="p-cat" className="field" value={form.category_id ?? ''} onChange={(e) => set('category_id', e.target.value ? Number(e.target.value) : null)}>
            <option value="">없음</option>
            {cats.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="p-desc">
            설명
          </label>
          <textarea id="p-desc" className="field min-h-32" value={form.description} onChange={(e) => set('description', e.target.value)} maxLength={5000} />
        </div>
        <div>
          <span className="label">상품 사진</span>
          <ImageListEditor bucket={PRODUCT_BUCKET} folder="products" value={form.images} onChange={(v) => set('images', v)} resolveUrl={productImageUrl} />
        </div>
        <div>
          <span className="label">상세페이지 사진</span>
          <ImageListEditor
            bucket={PRODUCT_BUCKET}
            folder="details"
            value={form.detail_images}
            onChange={(v) => set('detail_images', v)}
            resolveUrl={productImageUrl}
            max={20}
            ordered
            hint="상품 상세 화면 아래 ‘상품 자세히 보기’에 번호 순서대로 세로로 크게 보여요. (최대 20장)"
          />
        </div>
      </div>

      {/* 옵션 */}
      <div className="card mt-4 p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-extrabold">옵션 (색깔 · 모양 등)</h2>
          <span className="text-xs text-ink-mute">없으면 비워 두세요.</span>
        </div>
        <p className="mt-1 text-sm text-ink-soft">
          옵션을 넣으면 보호자가 상세페이지에서 옵션을 골라야 담을 수 있어요. 재고는 <b>옵션마다 따로</b> 세고, 1인 구매 제한은 <b>옵션을 합친 개수</b>로 계산해요.
        </p>
        {hasOptions && (
          <div className="mt-4 space-y-2">
            <div className="hidden grid-cols-[1fr_7rem_5rem_auto] gap-2 px-1 text-xs font-bold text-ink-mute sm:grid">
              <span>옵션 이름</span>
              <span className="text-right">재고</span>
              <span className="text-right">주문됨</span>
              <span />
            </div>
            {options.map((o, i) => (
              <div key={o.id ?? `new-${i}`} className="grid grid-cols-[1fr_6rem] items-center gap-2 rounded-2xl bg-cream p-2 sm:grid-cols-[1fr_7rem_5rem_auto]">
                <input
                  className="field py-2"
                  placeholder="예) 빨강"
                  aria-label={`옵션 ${i + 1} 이름`}
                  value={o.name}
                  maxLength={50}
                  onChange={(e) => changeOption(i, { name: e.target.value })}
                />
                <input
                  type="number"
                  min={o.sold_count}
                  className="field py-2 text-right"
                  aria-label={`옵션 ${i + 1} 재고`}
                  value={o.stock_total}
                  onChange={(e) => changeOption(i, { stock_total: num(e.target.value) })}
                />
                <span className="px-1 text-sm tabular-nums text-ink-soft sm:text-right">
                  <span className="sm:hidden">주문됨 </span>
                  {o.sold_count}개
                </span>
                <div className="flex justify-end gap-1">
                  <button type="button" className="rounded-full px-2 py-1 text-sm hover:bg-white disabled:opacity-30" disabled={i === 0} aria-label="위로" onClick={() => moveOption(i, -1)}>
                    ↑
                  </button>
                  <button type="button" className="rounded-full px-2 py-1 text-sm hover:bg-white disabled:opacity-30" disabled={i === options.length - 1} aria-label="아래로" onClick={() => moveOption(i, 1)}>
                    ↓
                  </button>
                  <button
                    type="button"
                    className="rounded-full px-2 py-1 text-sm text-berry hover:bg-white disabled:opacity-30"
                    aria-label={`옵션 ${o.name || i + 1} 삭제`}
                    disabled={o.sold_count > 0}
                    title={o.sold_count > 0 ? '주문이 있는 옵션은 지울 수 없어요' : undefined}
                    onClick={() => setOptions((list) => list.filter((_, j) => j !== i))}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        <button
          type="button"
          className="mt-4 rounded-2xl border-2 border-dashed border-line px-4 py-2 text-sm font-bold text-ink-soft hover:border-ink"
          disabled={options.length >= 30}
          onClick={() => setOptions((list) => [...list, { name: '', stock_total: 5, sold_count: 0 }])}
        >
          + 옵션 추가
        </button>
      </div>

      <div className="card mt-4 grid gap-5 p-6 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="p-price">
            가격 (원)
          </label>
          <input id="p-price" type="number" min={0} className="field" value={form.price} onChange={(e) => set('price', num(e.target.value))} />
          <p className="mt-1 text-xs text-ink-mute">이번 행사는 모두 0원이에요.</p>
        </div>
        <div>
          <label className="label" htmlFor="p-stock">
            총 재고 *
          </label>
          {hasOptions ? (
            <>
              <input id="p-stock" className="field bg-cream" value={optionStockTotal} readOnly />
              <p className="mt-1 text-xs text-ink-mute">옵션 재고를 더한 값이에요. 위 옵션 칸에서 바꿔 주세요.</p>
            </>
          ) : (
            <>
              <input id="p-stock" type="number" min={sold} className="field" value={form.stock_total} onChange={(e) => set('stock_total', num(e.target.value))} />
              <p className="mt-1 text-xs text-ink-mute">
                현재 주문 {sold}개 · 남은 수량 {Math.max(form.stock_total - sold, 0)}개 (0개가 되면 자동 품절)
              </p>
            </>
          )}
        </div>
        <div>
          <label className="label" htmlFor="p-limit">
            유아 1명당 최대 주문 수량 *
          </label>
          <input id="p-limit" type="number" min={1} max={99} className="field" value={form.max_per_child} onChange={(e) => set('max_per_child', Math.min(99, num(e.target.value)))} />
          {hasOptions && <p className="mt-1 text-xs text-ink-mute">옵션을 합친 개수예요. (예: 2개면 빨강 1 + 파랑 1까지)</p>}
        </div>
        <div>
          <label className="label" htmlFor="p-sort">
            정렬 순서
          </label>
          <input id="p-sort" type="number" className="field" value={form.sort_order} onChange={(e) => set('sort_order', Math.floor(Number(e.target.value) || 0))} />
          <p className="mt-1 text-xs text-ink-mute">작은 숫자가 먼저 보여요.</p>
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-cream px-4 py-3">
          <span className="font-bold">판매 공개</span>
          <Toggle on={form.is_published} onChange={(v) => set('is_published', v)} label="판매 공개" />
        </div>
        <div className="flex items-center justify-between rounded-2xl bg-cream px-4 py-3">
          <span className="font-bold">홈 추천 상품</span>
          <Toggle on={form.is_featured} onChange={(v) => set('is_featured', v)} label="추천 상품" />
        </div>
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
        <Link to="/admin/products" className="btn-ghost">
          취소
        </Link>
      </div>
    </form>
  )
}
