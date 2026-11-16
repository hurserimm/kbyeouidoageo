import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { adminGetProduct, adminSaveProduct, type ProductInput } from '../../lib/adminApi'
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
  is_published: false,
  is_featured: false,
  sort_order: 0,
}

export default function AdminProductEdit() {
  const { id } = useParams()
  const isNew = !id
  const navigate = useNavigate()
  const cats = useAsync(fetchCategories)
  const existing = useAsync<Product | null>(() => (id ? adminGetProduct(id) : Promise.resolve(null)), [id])
  const [form, setForm] = useState<ProductInput>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  useEffect(() => {
    if (existing.data) {
      const { category_id, name, description, price, stock_total, max_per_child, images, is_published, is_featured, sort_order } = existing.data
      setForm({ category_id, name, description, price, stock_total, max_per_child, images, is_published, is_featured, sort_order })
    }
  }, [existing.data])

  if (existing.loading) return <Loading />
  if (existing.error) return <ErrorBox error={existing.error} onRetry={existing.reload} />
  if (!isNew && !existing.data) return <p className="py-16 text-center">상품을 찾을 수 없어요.</p>

  const sold = existing.data?.sold_count ?? 0
  const set = <K extends keyof ProductInput>(k: K, v: ProductInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const num = (v: string) => (v === '' ? 0 : Math.max(0, Math.floor(Number(v))))

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setErr(null)
    if (!form.name.trim()) return setErr('상품명을 입력해 주세요.')
    if (form.stock_total < sold) return setErr(`이미 ${sold}개가 주문되어 총 재고를 ${sold}개보다 적게 할 수 없어요.`)
    if (form.max_per_child < 1) return setErr('1인 구매 제한은 1개 이상이어야 해요.')
    setSaving(true)
    try {
      await adminSaveProduct({ ...form, name: form.name.trim() }, id)
      const removed = (existing.data?.images ?? []).filter((p) => !form.images.includes(p))
      await removeImages(PRODUCT_BUCKET, removed)
      navigate('/admin/products')
    } catch (e2) {
      setErr(errorMessage(e2))
      setSaving(false)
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
          <span className="label">사진</span>
          <ImageListEditor bucket={PRODUCT_BUCKET} folder="products" value={form.images} onChange={(v) => set('images', v)} resolveUrl={productImageUrl} />
        </div>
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
          <input id="p-stock" type="number" min={sold} className="field" value={form.stock_total} onChange={(e) => set('stock_total', num(e.target.value))} />
          <p className="mt-1 text-xs text-ink-mute">
            현재 주문 {sold}개 · 남은 수량 {Math.max(form.stock_total - sold, 0)}개 (0개가 되면 자동 품절)
          </p>
        </div>
        <div>
          <label className="label" htmlFor="p-limit">
            유아 1명당 최대 주문 수량 *
          </label>
          <input id="p-limit" type="number" min={1} max={99} className="field" value={form.max_per_child} onChange={(e) => set('max_per_child', Math.min(99, num(e.target.value)))} />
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
