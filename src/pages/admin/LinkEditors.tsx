import { useState } from 'react'
import { moveItem } from '../../lib/format'
import { AddItemButton, RowControls } from './ListControls'
import { BUILTIN_TARGETS, isExternal, pagePath, type ButtonItem, type ButtonStyle, type CustomPage, type LinkItem } from '../../lib/pages'

const EXTERNAL = '__external__'

export const STYLE_LABEL: Record<ButtonStyle, string> = {
  primary: '검은 버튼',
  ghost: '테두리 버튼',
  sun: '노란 버튼',
}

/** 버튼 · 메뉴가 갈 곳 고르기: 기본 화면 / 내가 만든 페이지 / 다른 사이트 주소 */
export function LinkPicker({ value, onChange, pages, label }: { value: string; onChange: (to: string) => void; pages: CustomPage[]; label: string }) {
  const known = [...BUILTIN_TARGETS.map((t) => t.to), ...pages.map((p) => pagePath(p.slug))]
  const [external, setExternal] = useState(isExternal(value))
  const selectValue = external ? EXTERNAL : value
  const missing = !external && value && !known.includes(value)

  return (
    <div className="grid min-w-0 gap-1.5">
      <select
        className="field py-2 text-sm"
        aria-label={`${label} 가는 곳`}
        value={selectValue}
        onChange={(e) => {
          if (e.target.value === EXTERNAL) {
            setExternal(true)
            onChange(isExternal(value) ? value : 'https://')
          } else {
            setExternal(false)
            onChange(e.target.value)
          }
        }}
      >
        <optgroup label="기본 화면">
          {BUILTIN_TARGETS.map((t) => (
            <option key={t.to} value={t.to}>
              {t.label}
            </option>
          ))}
        </optgroup>
        {pages.length > 0 && (
          <optgroup label="내가 만든 페이지">
            {pages.map((p) => (
              <option key={p.id} value={pagePath(p.slug)}>
                {p.title}
                {p.is_published ? '' : ' (비공개)'}
              </option>
            ))}
          </optgroup>
        )}
        {missing && <option value={value}>⚠ 없는 페이지 ({value})</option>}
        <option value={EXTERNAL}>다른 사이트 주소 직접 입력…</option>
      </select>
      {external && (
        <input
          className="field py-2 text-sm"
          type="url"
          inputMode="url"
          placeholder="https://..."
          aria-label={`${label} 다른 사이트 주소`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      {missing && <p className="text-xs font-semibold text-berry">이 페이지는 삭제됐어요. 다른 곳을 골라 주세요.</p>}
    </div>
  )
}

/** 버튼 모양 고르기 (검은 / 테두리 / 노란) */
export function ButtonStyleSelect({ value, onChange, label }: { value: ButtonStyle; onChange: (s: ButtonStyle) => void; label: string }) {
  return (
    <select className="field py-2 text-sm" aria-label={`${label} 모양`} value={value} onChange={(e) => onChange(e.target.value as ButtonStyle)}>
      {(Object.keys(STYLE_LABEL) as ButtonStyle[]).map((s) => (
        <option key={s} value={s}>
          {STYLE_LABEL[s]}
        </option>
      ))}
    </select>
  )
}

/** 메뉴 / 버튼 / 링크 목록: 추가 · 삭제 · 이름 · 가는 곳 · 순서 (버튼이면 모양도) */
export function LinkListEditor<T extends LinkItem | ButtonItem>({
  value,
  onChange,
  pages,
  withStyle = false,
  max = 12,
  noun,
  newItem,
}: {
  value: T[]
  onChange: (next: T[]) => void
  pages: CustomPage[]
  withStyle?: boolean
  max?: number
  noun: string
  newItem: () => T
}) {
  const change = (i: number, patch: Partial<ButtonItem>) => onChange(value.map((x, j) => (j === i ? { ...x, ...patch } : x)))
  return (
    <div className="space-y-2">
      {value.length === 0 && <p className="rounded-2xl bg-cream px-4 py-3 text-sm text-ink-mute">아직 없어요. 아래 버튼으로 추가해 주세요.</p>}
      {value.map((it, i) => (
        <div key={i} className="flex gap-2 rounded-2xl bg-cream p-2">
          <div className={`grid flex-1 items-start gap-2 ${withStyle ? 'sm:grid-cols-[1fr_1.3fr_8rem]' : 'sm:grid-cols-[1fr_1.3fr]'}`}>
            <input
              className="field py-2 text-sm"
              placeholder={`${noun} 이름`}
              aria-label={`${noun} ${i + 1} 이름`}
              value={it.label}
              maxLength={40}
              onChange={(e) => change(i, { label: e.target.value })}
            />
            <LinkPicker value={it.to} onChange={(to) => change(i, { to })} pages={pages} label={`${noun} ${i + 1}`} />
            {withStyle && <ButtonStyleSelect value={(it as ButtonItem).style} onChange={(style) => change(i, { style })} label={`${noun} ${i + 1}`} />}
          </div>
          <RowControls
            index={i}
            count={value.length}
            label={`${noun} ${it.label || i + 1}`}
            onMove={(d) => onChange(moveItem(value, i, d))}
            onRemove={() => onChange(value.filter((_, j) => j !== i))}
          />
        </div>
      ))}
      <AddItemButton disabled={value.length >= max} onClick={() => onChange([...value, newItem()])}>
        + {noun} 추가
      </AddItemButton>
    </div>
  )
}
