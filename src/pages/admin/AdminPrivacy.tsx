import { useState } from 'react'
import { adminPurgePersonalData } from '../../lib/adminApi'
import { useSite } from '../../lib/site'
import { errorMessage } from '../../lib/errors'
import { Alert } from '../../components/States'

const PHRASE = '개인정보삭제'

export default function AdminPrivacy() {
  const { settings } = useSite()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)

  const run = async () => {
    if (!confirm('모든 주문의 유아 이름과 확인번호를 삭제합니다. 되돌릴 수 없어요. 엑셀을 먼저 내려받으셨나요?')) return
    setBusy(true)
    setMsg(null)
    try {
      const n = await adminPurgePersonalData(text)
      setMsg({ tone: 'success', text: `${n}건의 주문에서 개인정보를 삭제했어요.` })
      setText('')
    } catch (e) {
      setMsg({ tone: 'error', text: errorMessage(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-3xl">주문 개인정보 삭제</h1>
      <div className="card mt-6 space-y-4 p-6 text-sm leading-relaxed">
        <p>
          보호자에게 안내한 보관 기간은 <b>{settings.retention}</b>예요. 행사가 끝나고 상품 전달이 모두 끝나면 아래 기능으로 개인정보를 지워 주세요.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-ink-soft">
          <li>
            삭제: 모든 주문의 <b>유아 이름</b>, <b>보호자 확인번호(암호화값)</b>, <b>유아 구분값</b>, <b>교사 메모</b>
          </li>
          <li>유지: 주문번호, 학급, 상품별 주문 수량 (통계용)</li>
          <li>삭제한 뒤에는 보호자도 주문을 조회할 수 없어요.</li>
          <li>내려받은 엑셀 파일도 함께 지워 주세요.</li>
        </ul>
        <div>
          <label className="label" htmlFor="purge-confirm">
            확인을 위해 <code className="rounded bg-cream px-1.5 py-0.5">{PHRASE}</code>를 입력하세요
          </label>
          <input id="purge-confirm" className="field" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
        </div>
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <button type="button" className="btn-danger w-full" disabled={text !== PHRASE || busy} onClick={run}>
          {busy ? '삭제 중…' : '주문 개인정보 모두 삭제'}
        </button>
      </div>
    </div>
  )
}
