import type { ReactNode } from 'react'
import { cx } from '../../lib/format'
import { Alert } from '../../components/States'

const ctrl = 'rounded-full px-2 py-1 text-sm hover:bg-white disabled:opacity-30'

/** 목록 한 줄의 ↑ ↓ ✕ 버튼 (onRemove 가 없으면 ✕ 숨김) */
export function RowControls({
  index,
  count,
  label,
  onMove,
  onRemove,
  removeDisabledReason,
  horizontal = false,
}: {
  index: number
  count: number
  /** 화면 읽기 프로그램용 이름 (예: '메뉴 2') */
  label: string
  onMove: (d: number) => void
  onRemove?: () => void
  /** 지울 수 없는 이유 (있으면 ✕ 비활성) */
  removeDisabledReason?: string
  horizontal?: boolean
}) {
  return (
    <div className={cx('flex gap-1', horizontal ? 'items-center' : 'flex-col')}>
      <button type="button" className={ctrl} disabled={index === 0} aria-label={`${label} 위로`} onClick={() => onMove(-1)}>
        ↑
      </button>
      <button type="button" className={ctrl} disabled={index === count - 1} aria-label={`${label} 아래로`} onClick={() => onMove(1)}>
        ↓
      </button>
      {onRemove && (
        <button
          type="button"
          className={`${ctrl} text-berry`}
          aria-label={`${label} 삭제`}
          disabled={!!removeDisabledReason}
          title={removeDisabledReason}
          onClick={onRemove}
        >
          ✕
        </button>
      )}
    </div>
  )
}

/** 점선 테두리 '+ 추가' 버튼 */
export function AddItemButton({ onClick, disabled, children, className }: { onClick: () => void; disabled?: boolean; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cx(
        'rounded-2xl border-2 border-dashed border-line bg-white px-4 py-2 text-sm font-bold text-ink-soft hover:border-ink hover:text-ink disabled:opacity-40',
        className,
      )}
    >
      {children}
    </button>
  )
}

/** 'SQL 을 아직 실행하지 않았어요' 안내 */
export function SqlMissing({ file, what }: { file: string; what: string }) {
  return (
    <Alert>
      {what} 테이블이 아직 없어요. Supabase SQL Editor에서 <b>supabase/migrations/{file}</b>을 실행해 주세요.
    </Alert>
  )
}
