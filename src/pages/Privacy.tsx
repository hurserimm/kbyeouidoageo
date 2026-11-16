import { PrivacyNotice } from '../components/PrivacyNotice'

export default function Privacy() {
  return (
    <div className="container-page max-w-3xl pt-10 sm:pt-14">
      <p className="text-sm font-extrabold tracking-widest text-sky">PRIVACY</p>
      <h1 className="section-title mt-1">개인정보 수집·이용 안내</h1>
      <div className="card mt-8 p-6 sm:p-8">
        <PrivacyNotice />
      </div>
      <div className="mt-6 space-y-2 text-sm text-ink-soft">
        <p>· 보호자 확인번호는 되돌릴 수 없는 방식(bcrypt)으로 암호화해 저장하며, 선생님도 원래 번호를 볼 수 없습니다.</p>
        <p>· 전시·기록에 쓰이는 유아 사진은 공개에 동의한 자료만 사용합니다.</p>
        <p>· 이 사이트는 광고·분석용 추적 도구를 사용하지 않습니다.</p>
      </div>
    </div>
  )
}
