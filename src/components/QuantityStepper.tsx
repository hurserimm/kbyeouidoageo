import { Minus, Plus } from './Icons'

export function QuantityStepper({
  value,
  min = 1,
  max,
  onChange,
  label = '수량',
}: {
  value: number
  min?: number
  max: number
  onChange: (n: number) => void
  label?: string
}) {
  return (
    <div className="inline-flex items-center rounded-full border-2 border-ink bg-white" role="group" aria-label={label}>
      <button
        type="button"
        className="flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-30"
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label="수량 줄이기"
      >
        <Minus />
      </button>
      <span className="min-w-8 text-center text-lg font-bold tabular-nums" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="flex h-11 w-11 items-center justify-center rounded-full disabled:opacity-30"
        onClick={() => onChange(Math.min(max, value + 1))}
        disabled={value >= max}
        aria-label="수량 늘리기"
      >
        <Plus />
      </button>
    </div>
  )
}
