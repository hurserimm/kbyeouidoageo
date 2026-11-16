import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminDeleteProduct, adminListProducts, adminSetProductFlag } from '../../lib/adminApi'
import { fetchCategories } from '../../lib/api'
import { errorMessage } from '../../lib/errors'
import { removeImages, PRODUCT_BUCKET } from '../../lib/images'
import { Toggle } from '../../components/Toggle'
import { remainingStock, type Product } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { ProductImage } from '../../components/ProductImage'
import { Alert, ErrorBox, Loading } from '../../components/States'

export default function AdminProducts() {
  const { data, loading, error, reload, setData } = useAsync(adminListProducts)
  const cats = useAsync(fetchCategories)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  if (loading && !data) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  const list = data ?? []

  const flag = async (p: Product, patch: Partial<Pick<Product, 'is_published' | 'is_featured'>>) => {
    setData(list.map((x) => (x.id === p.id ? { ...x, ...patch } : x)))
    try {
      await adminSetProductFlag(p.id, patch)
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
      reload()
    }
  }

  const remove = async (p: Product) => {
    if (!confirm(`‘${p.name}’ 상품을 삭제할까요? 되돌릴 수 없어요.`)) return
    try {
      await adminDeleteProduct(p.id)
      await removeImages(PRODUCT_BUCKET, p.images)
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
      {msg && (
        <div className="mt-4">
          <Alert tone={msg.tone}>{msg.text}</Alert>
        </div>
      )}

      <div className="mt-5 overflow-x-auto rounded-3xl border border-line bg-white">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="bg-cream text-left text-xs text-ink-soft">
            <tr>
              <th className="px-4 py-3">상품</th>
              <th className="px-3 py-3">카테고리</th>
              <th className="px-3 py-3 text-right">주문 / 재고</th>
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
                    <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-line">
                      <ProductImage path={p.images[0]} name={p.name} />
                    </span>
                    {p.name}
                  </Link>
                </td>
                <td className="px-3 py-3 text-ink-soft">{cats.data?.find((c) => c.id === p.category_id)?.name ?? '-'}</td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {p.sold_count} / {p.stock_total}
                  {remainingStock(p) === 0 && <span className="badge ml-2 bg-berry text-white">품절</span>}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{p.max_per_child}개</td>
                <td className="px-3 py-3 text-center">
                  <Toggle on={p.is_published} label={`${p.name} 공개`} onChange={(v) => flag(p, { is_published: v })} />
                </td>
                <td className="px-3 py-3 text-center">
                  <Toggle on={p.is_featured} label={`${p.name} 추천`} onChange={(v) => flag(p, { is_featured: v })} />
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
                <td colSpan={7} className="py-12 text-center text-ink-soft">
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
