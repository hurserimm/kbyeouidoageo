import { useState } from 'react'
import { productImageUrl } from '../lib/images'
import { cx } from '../lib/format'

const TINTS = ['#FFE58A', '#BDE8FB', '#FFD3C9', '#D7F0C8', '#E9DDFB', '#FFF2C0']

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

/** 상품 사진. 사진이 없으면 상품 이름으로 만든 일러스트 자리표시 */
export function ProductImage({
  path,
  name,
  className,
  sizes,
}: {
  path?: string
  name: string
  className?: string
  sizes?: string
}) {
  const [failed, setFailed] = useState(false)
  const url = path ? productImageUrl(path) : ''
  if (url && !failed) {
    return (
      <img
        src={url}
        alt={name}
        loading="lazy"
        decoding="async"
        sizes={sizes}
        onError={() => setFailed(true)}
        className={cx('h-full w-full object-contain', className)}
      />
    )
  }
  const h = hash(name)
  const tint = TINTS[h % TINTS.length]
  const shape = h % 3
  return (
    <div
      className={cx('flex h-full w-full items-center justify-center', className)}
      style={{ backgroundColor: tint }}
      role="img"
      aria-label={`${name} (사진 준비 중)`}
    >
      <svg viewBox="0 0 100 100" className="h-1/2 w-1/2 opacity-90" aria-hidden="true">
        {shape === 0 && <circle cx="50" cy="50" r="34" fill="#fff" />}
        {shape === 1 && <rect x="18" y="18" width="64" height="64" rx="18" fill="#fff" />}
        {shape === 2 && <path d="M50 12l11 24 26 3-19 18 5 26-23-13-23 13 5-26-19-18 26-3z" fill="#fff" />}
        <text x="50" y="62" textAnchor="middle" fontSize="34" fontFamily="Jua, sans-serif" fill="#212121">
          {name.trim().charAt(0)}
        </text>
      </svg>
    </div>
  )
}
