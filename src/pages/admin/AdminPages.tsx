import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage } from '../../lib/errors'
import { SITE_BUCKET, removeImages } from '../../lib/images'
import { adminDeletePage, adminListPages, adminSavePage, pageImages, pagePath, type CustomPage } from '../../lib/pages'
import { useAsync } from '../../lib/useAsync'
import { Toggle } from '../../components/Toggle'
import { Alert, ErrorBox, Loading } from '../../components/States'

export default function AdminPages() {
  const { data, loading, error, reload } = useAsync(adminListPages)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  if (loading && !data) return <Loading />
  if (error)
    return (
      <div className="mx-auto max-w-2xl">
        <h1 className="font-display text-3xl">페이지</h1>
        <div className="mt-6">
          <Alert>
            페이지 테이블이 아직 없어요. Supabase SQL Editor에서 <b>supabase/migrations/20261126000000_custom_pages.sql</b>을 실행해 주세요.
          </Alert>
        </div>
        <ErrorBox error={error} onRetry={reload} />
      </div>
    )
  const list = data ?? []

  const togglePublish = async (p: CustomPage, v: boolean) => {
    setMsg(null)
    try {
      await adminSavePage({ is_published: v }, p.id)
      reload()
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    }
  }

  const remove = async (p: CustomPage) => {
    if (!confirm(`‘${p.title}’ 페이지를 삭제할까요? 되돌릴 수 없어요.\n\n이 페이지로 가는 메뉴 · 버튼이 있다면 사이트 설정에서 함께 지워 주세요.`)) return
    setMsg(null)
    try {
      await adminDeletePage(p.id)
      await removeImages(SITE_BUCKET, pageImages(p.blocks)).catch(() => {})
      setMsg({ tone: 'success', text: `‘${p.title}’ 페이지를 삭제했어요.` })
      reload()
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    }
  }

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">페이지</h1>
          <p className="mt-1 text-sm text-ink-soft">
            제목 · 글 · 사진 · 버튼을 쌓아 새 페이지를 만들 수 있어요. 만든 페이지는 <b>사이트 설정 → 메뉴 · 버튼</b>에서 메뉴나 버튼으로 연결해요.
          </p>
        </div>
        <Link to="/admin/pages/new" className="btn-primary btn-sm whitespace-nowrap">
          + 새 페이지
        </Link>
      </div>

      {msg && (
        <div className="mt-4">
          <Alert tone={msg.tone}>{msg.text}</Alert>
        </div>
      )}

      <div className="mt-5 overflow-x-auto rounded-3xl border border-line bg-white">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-cream text-left text-xs text-ink-soft">
            <tr>
              <th className="px-4 py-3">페이지 제목</th>
              <th className="px-3 py-3">주소</th>
              <th className="px-3 py-3 text-center">공개</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3">
                  <Link to={`/admin/pages/${p.id}`} className="font-bold hover:underline">
                    {p.title}
                  </Link>
                  <span className="block text-xs text-ink-mute">블록 {p.blocks.length}개</span>
                </td>
                <td className="px-3 py-3 font-mono text-xs text-ink-soft">{pagePath(p.slug)}</td>
                <td className="px-3 py-3 text-center">
                  <Toggle on={p.is_published} label={`${p.title} 공개`} onChange={(v) => togglePublish(p, v)} />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  {p.is_published && (
                    <a href={pagePath(p.slug)} target="_blank" rel="noreferrer" className="mr-3 font-bold underline">
                      보기 ↗
                    </a>
                  )}
                  <Link to={`/admin/pages/${p.id}`} className="font-bold underline">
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
                <td colSpan={4} className="py-12 text-center text-ink-soft">
                  아직 만든 페이지가 없어요. 오른쪽 위 <b>+ 새 페이지</b>를 눌러 보세요.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-4 text-xs text-ink-mute">
        상품 목록 · 장바구니 · 주문서 · 주문 조회 같은 기본 화면은 주문에 꼭 필요해서 지울 수 없어요. 대신 사이트 설정에서 메뉴 · 버튼을 빼면 화면에서 감출 수 있어요.
      </p>
    </div>
  )
}
