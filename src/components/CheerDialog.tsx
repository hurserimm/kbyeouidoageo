import { useEffect, useRef, useState } from 'react'
import { CHEER_MSG_MAX, CHEER_NICK_MAX } from '../lib/cheers'
import { useSite } from '../lib/site'
import { useKeys } from '../lib/useKeys'

export interface CheerInput {
  nickname: string
  message: string
}

/**
 * '주문 확정'을 누르면 뜨는 창.
 * [응원의 말 작성하기] → 닉네임 + 응원 입력 후 주문 / [다음에 할게요] → 바로 주문
 */
export function CheerDialog({
  submitting,
  onConfirm,
  onClose,
}: {
  submitting: boolean
  /** cheer 가 null 이면 응원 없이 주문 */
  onConfirm: (cheer: CheerInput | null) => void
  onClose: () => void
}) {
  const { settings: s } = useSite()
  const [writing, setWriting] = useState(false)
  const [nickname, setNickname] = useState('')
  const [message, setMessage] = useState('')
  const [touched, setTouched] = useState(false)
  const firstRef = useRef<HTMLButtonElement>(null)
  const nickRef = useRef<HTMLInputElement>(null)

  useKeys(!submitting, { Escape: onClose }, true)
  useEffect(() => {
    if (writing) nickRef.current?.focus()
    else firstRef.current?.focus()
  }, [writing])

  const nickOk = nickname.trim().length >= 1 && nickname.trim().length <= CHEER_NICK_MAX
  const msgOk = message.trim().length >= 1 && message.trim().length <= CHEER_MSG_MAX

  const submitCheer = () => {
    setTouched(true)
    if (!nickOk || !msgOk) return
    onConfirm({ nickname: nickname.trim(), message: message.trim() })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center" onClick={() => !submitting && onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cheer-title"
        className="max-h-[90dvh] w-full max-w-md animate-rise overflow-y-auto rounded-3xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="text-center text-4xl" aria-hidden="true">
          💌
        </p>
        <h2 id="cheer-title" className="mt-2 text-center text-lg font-extrabold">
          {s.cheerPromptTitle}
        </h2>
        {s.cheerPromptBody && <p className="mt-2 whitespace-pre-line text-center text-sm text-ink-soft">{s.cheerPromptBody}</p>}

        {writing ? (
          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="cheer-nick" className="label">
                닉네임 <span className="font-normal text-ink-mute">(실명 대신 · 최대 {CHEER_NICK_MAX}자)</span>
              </label>
              <input
                ref={nickRef}
                id="cheer-nick"
                className="field"
                value={nickname}
                maxLength={CHEER_NICK_MAX}
                autoComplete="off"
                placeholder="예) 별님네, 하늘빛 응원단"
                onChange={(e) => setNickname(e.target.value)}
              />
              {touched && !nickOk && <p className="mt-1 text-sm font-semibold text-berry">닉네임을 적어 주세요.</p>}
            </div>
            <div>
              <label htmlFor="cheer-msg" className="label">
                응원의 말
              </label>
              <textarea
                id="cheer-msg"
                className="field min-h-28"
                value={message}
                maxLength={CHEER_MSG_MAX}
                placeholder="예) 직접 만든 물건이라 더 소중해요. 멋진 가게를 열어 줘서 고마워!"
                onChange={(e) => setMessage(e.target.value)}
              />
              <div className="mt-1 flex justify-between text-xs">
                <span className="font-semibold text-berry">{touched && !msgOk ? '응원의 말을 적어 주세요.' : ''}</span>
                <span className="tabular-nums text-ink-mute">
                  {message.length} / {CHEER_MSG_MAX}
                </span>
              </div>
            </div>
            <div className="grid gap-2">
              <button type="button" className="btn-primary w-full" disabled={submitting} onClick={submitCheer}>
                {submitting ? '주문을 보내는 중…' : '응원 남기고 주문 확정'}
              </button>
              <button type="button" className="btn-ghost w-full" disabled={submitting} onClick={() => onConfirm(null)}>
                다음에 할게요
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 grid gap-2">
            <button ref={firstRef} type="button" className="btn-primary w-full" disabled={submitting} onClick={() => setWriting(true)}>
              응원의 말 작성하기
            </button>
            <button type="button" className="btn-ghost w-full" disabled={submitting} onClick={() => onConfirm(null)}>
              {submitting ? '주문을 보내는 중…' : '다음에 할게요'}
            </button>
          </div>
        )}
        <p className="mt-4 text-center text-xs text-ink-mute">어느 쪽을 골라도 주문은 똑같이 접수돼요.</p>
      </div>
    </div>
  )
}
