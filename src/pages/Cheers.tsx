import { fetchCheers } from '../lib/cheers'
import { useSite } from '../lib/site'
import { useAsync } from '../lib/useAsync'
import { CheerCards } from '../components/CheerList'
import { Empty, ErrorBox, Loading } from '../components/States'

/** 응원 게시판: 교사가 공개한 응원의 말만 보여요 */
export default function Cheers() {
  const { settings: s } = useSite()
  const { data, loading, error, reload } = useAsync(() => fetchCheers())

  return (
    <div className="container-page pt-10 sm:pt-14">
      <p className="text-sm font-extrabold tracking-widest text-sky">{s.cheersEyebrow}</p>
      <h1 className="section-title mt-1">{s.cheersTitle}</h1>
      {s.cheersDescription && <p className="mt-2 max-w-2xl whitespace-pre-line text-ink-soft">{s.cheersDescription}</p>}

      <div className="mt-8">
        {loading ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} onRetry={reload} />
        ) : !data || data.length === 0 ? (
          <Empty title="아직 공개된 응원이 없어요">
            <p className="text-ink-soft">주문할 때 응원의 말을 남기면 선생님이 확인한 뒤 이곳에 올려 드려요.</p>
          </Empty>
        ) : (
          <CheerCards cheers={data} />
        )}
      </div>
    </div>
  )
}
