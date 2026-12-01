import type { ReactNode } from 'react'
import { cx } from '../lib/format'

/** 상세페이지 큰 사진 아래 작은 사진 줄 (누르면 그 사진으로) */
export function PhotoThumbs({ count, active, onSelect, render }: { count: number; active: number; onSelect: (i: number) => void; render: (i: number) => ReactNode }) {
  if (count < 2) return null
  return (
    <div className="mt-3 flex gap-2 overflow-x-auto">
      {Array.from({ length: count }, (_, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onSelect(i)}
          className={cx(
            'h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 bg-white transition sm:h-20 sm:w-20',
            active === i ? 'border-ink' : 'border-transparent opacity-60 hover:opacity-100',
          )}
          aria-label={`${i + 1}번째 사진 보기`}
          aria-current={active === i}
        >
          {render(i)}
        </button>
      ))}
    </div>
  )
}
