import { siteImageUrl } from '../lib/images'
import { cx } from '../lib/format'

/** 관리자가 사이트 설정에서 올린 사진 (없으면 아무것도 그리지 않음) */
export function SiteImage({ path, alt = '', className }: { path?: string | null; alt?: string; className?: string }) {
  if (!path) return null
  return <img src={siteImageUrl(path)} alt={alt} loading="lazy" decoding="async" className={cx('object-contain', className)} />
}
