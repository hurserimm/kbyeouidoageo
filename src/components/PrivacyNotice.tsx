import { useSite } from '../lib/site'

/** 개인정보 수집·이용 안내 (주문 화면 / 안내 페이지 공용) */
export function PrivacyNotice() {
  const { settings } = useSite()
  return (
    <dl className="grid gap-3 text-sm leading-relaxed text-ink-soft sm:grid-cols-[7rem_1fr] sm:gap-x-4">
      <dt className="font-bold text-ink">수집 항목</dt>
      <dd>자녀 학급, 자녀 이름, 보호자 확인번호(숫자 4자리, 암호화 저장)</dd>
      <dt className="font-bold text-ink">수집 목적</dt>
      <dd>{settings.eventName} 상품 주문 접수, 유아별 구매 수량 확인, 행사 당일 상품 전달, 주문 조회·취소 본인 확인</dd>
      <dt className="font-bold text-ink">보관 기간</dt>
      <dd>{settings.retention} 보관 후 이름과 확인번호를 삭제합니다. (상품별 주문 수량 통계만 남습니다)</dd>
      <dt className="font-bold text-ink">열람 범위</dt>
      <dd>담당 교사(관리자 계정)만 볼 수 있으며, 다른 보호자는 볼 수 없습니다.</dd>
      <dt className="font-bold text-ink">거부 권리</dt>
      <dd>동의하지 않을 수 있으나, 이 경우 온라인 사전 주문이 어렵습니다. 담임 선생님께 직접 신청해 주세요.</dd>
      <dt className="font-bold text-ink">삭제 요청</dt>
      <dd>보관 기간 전이라도 담임 선생님께 요청하시면 바로 삭제해 드립니다.</dd>
    </dl>
  )
}
