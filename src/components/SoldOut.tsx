import { siteImageUrl } from '../lib/images'
import { useSite } from '../lib/site'

/** 품절 상품 위에 덮는 표시 — 관리자가 올린 품절 이미지가 있으면 그 이미지를 사용 */
export function SoldOutOverlay({ large = false }: { large?: boolean }) {
  const { settings } = useSite()
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-[1px]">
      {settings.soldOutImage ? (
        <img
          src={siteImageUrl(settings.soldOutImage)}
          alt={settings.soldOutLabel || '품절'}
          className={large ? 'h-3/5 w-3/5 object-contain' : 'h-2/3 w-2/3 object-contain'}
        />
      ) : (
        <span className={`badge bg-berry text-white ${large ? 'px-6 py-3 text-xl' : 'px-4 py-2 text-sm'}`}>
          {settings.soldOutLabel || '품절'}
        </span>
      )}
    </div>
  )
}
