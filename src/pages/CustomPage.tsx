import { Link, useParams } from 'react-router-dom'
import { siteImageUrl } from '../lib/images'
import { fetchPage, type PageBlock } from '../lib/pages'
import { useAsync } from '../lib/useAsync'
import { BUTTON_CLASS, SmartLink } from '../components/SmartLink'
import { Empty, ErrorBox, Loading } from '../components/States'

/** 블록 하나 그리기 (관리자 페이지 편집 화면의 미리보기에서도 사용) */
export function BlockView({ block }: { block: PageBlock }) {
  switch (block.type) {
    case 'heading':
      return block.text.trim() ? <h2 className="section-title pt-4">{block.text}</h2> : null
    case 'text':
      return block.text.trim() ? <p className="whitespace-pre-line text-lg leading-relaxed text-ink-soft">{block.text}</p> : null
    case 'image':
      return block.image ? (
        <figure>
          {/* 올린 사진 비율 그대로 (잘리지 않게) */}
          <img src={siteImageUrl(block.image)} alt={block.caption || ''} loading="lazy" decoding="async" className="mx-auto block h-auto max-w-full rounded-3xl" />
          {block.caption && <figcaption className="mt-2 text-center text-sm text-ink-mute">{block.caption}</figcaption>}
        </figure>
      ) : null
    case 'button':
      return block.label.trim() ? (
        <div>
          <SmartLink to={block.to} className={BUTTON_CLASS[block.style] ?? 'btn-primary'}>
            {block.label}
          </SmartLink>
        </div>
      ) : null
    default:
      return null
  }
}

export default function CustomPage() {
  const { slug = '' } = useParams()
  const { data: page, loading, error, reload } = useAsync(() => fetchPage(slug), [slug])

  if (loading) return <Loading />
  if (error) return <ErrorBox error={error} onRetry={reload} />
  if (!page)
    return (
      <Empty title="페이지를 찾을 수 없어요">
        <Link to="/" className="btn-primary mt-4">
          홈으로
        </Link>
      </Empty>
    )

  return (
    <article className="container-page max-w-3xl pt-10 sm:pt-14">
      <h1 className="font-display text-4xl leading-tight sm:text-5xl">{page.title}</h1>
      <div className="mt-8 space-y-6">
        {page.blocks.map((b, i) => (
          <BlockView key={i} block={b} />
        ))}
      </div>
    </article>
  )
}
