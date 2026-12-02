import { AppError } from './supabase'

/** DB 함수 오류 코드를 보호자/교사가 이해할 수 있는 문장으로 변환 */
export function errorMessage(err: unknown): string {
  const e = toAppError(err)
  const name = e.detail ? `‘${e.detail}’` : '상품'
  switch (e.code) {
    case 'OUT_OF_STOCK':
      return e.hint && Number(e.hint) > 0
        ? `${name}의 남은 수량이 부족해요. 수량을 줄여 주세요.`
        : `${name}이(가) 방금 품절되었어요. 장바구니에서 빼 주세요.`
    case 'LIMIT_EXCEEDED':
      return e.hint && Number(e.hint) > 0
        ? `${name}은(는) 유아 1명당 구매 제한이 있어요. 이미 주문한 수량을 빼면 ${e.hint}개까지 더 주문할 수 있어요.`
        : `${name}은(는) 이 유아 이름으로 이미 최대 수량을 주문했어요.`
    case 'CATEGORY_LIMIT_EXCEEDED':
      return e.hint && Number(e.hint) > 0
        ? `‘${e.detail ?? ''}’ 종류 상품은 유아 1명당 합쳐서 주문할 수 있는 수량이 정해져 있어요. 이미 주문한 수량을 빼면 ${e.hint}개까지 더 주문할 수 있어요.`
        : `‘${e.detail ?? ''}’ 종류 상품은 이 유아 이름으로 이미 최대 수량을 주문했어요.`
    case 'PRODUCT_UNAVAILABLE':
      return `${name}은(는) 지금 주문할 수 없는 상품이에요. 장바구니에서 빼 주세요.`
    case 'CONSENT_REQUIRED':
      return '개인정보 수집·이용에 동의해 주세요.'
    case 'INVALID_CLASS':
      return '자녀의 학급을 선택해 주세요.'
    case 'INVALID_NAME':
      return '자녀 이름을 1~20자로 입력해 주세요.'
    case 'INVALID_PIN':
      return '보호자 확인번호는 숫자 4자리로 입력해 주세요.'
    case 'INVALID_QUANTITY':
      return '수량을 다시 확인해 주세요.'
    case 'EMPTY_CART':
      return '장바구니가 비어 있어요.'
    case 'DUPLICATE_REQUEST':
      return '이미 처리된 주문 요청이에요. 새로고침 후 다시 시도해 주세요.'
    case 'ORDER_NOT_FOUND':
      return '주문번호 또는 확인번호가 맞지 않아요.'
    case 'LOOKUP_LOCKED':
      return '확인번호를 여러 번 틀려 조회가 잠겼어요. 담임 선생님께 문의해 주세요.'
    case 'CANNOT_CANCEL':
      return '이미 준비가 시작되었거나 취소된 주문이라 취소할 수 없어요. 선생님께 문의해 주세요.'
    case 'FORBIDDEN':
      return '관리자 권한이 없어요.'
    case 'CONFIRM_REQUIRED':
      return '확인 문구를 정확히 입력해 주세요.'
    case 'NOT_CONNECTED':
      return '데모 모드에서는 사용할 수 없는 기능이에요. (Supabase 미연결)'
    case 'NETWORK':
      return '인터넷 연결을 확인한 뒤 다시 시도해 주세요.'
    case 'products_not_oversold':
      return '이미 주문된 수량보다 총 재고를 적게 설정할 수 없어요.'
    case 'OPTION_REQUIRED':
      return `${name}의 옵션을 골라 주세요. 장바구니에서 빼고 다시 담아 주세요.`
    case 'OPTION_UNAVAILABLE':
      return `${name}의 고른 옵션이 바뀌었어요. 장바구니에서 빼고 다시 담아 주세요.`
    case 'OPTION_IN_USE':
      return `옵션 ${name}은(는) 이미 주문이 있어 삭제할 수 없어요. 재고를 주문 수량만큼으로 줄여 주세요.`
    case 'OPTION_STOCK_TOO_LOW':
      return `옵션 ${name}은(는) 이미 ${e.hint ?? ''}개 주문되어 그보다 적게 할 수 없어요.`
    case 'DUPLICATE_OPTION':
      return '같은 이름의 옵션이 있어요. 옵션 이름을 서로 다르게 적어 주세요.'
    case 'INVALID_NICKNAME':
      return '닉네임을 1~20자로 적어 주세요.'
    case 'INVALID_MESSAGE':
      return '응원의 말을 1~300자로 적어 주세요.'
    case 'CHEER_EXISTS':
      return '이 주문으로는 이미 응원의 말을 남겼어요.'
    case 'DUPLICATE_SLUG':
      return '같은 주소를 쓰는 페이지가 이미 있어요. 다른 주소를 적어 주세요.'
    case 'INVALID_SLUG':
      return '페이지 주소는 영어 소문자 · 숫자 · - 만 쓸 수 있어요. (예: our-works)'
    case 'INVALID_OPTIONS':
      return '옵션 이름(1~50자)과 재고(0 이상)를 확인해 주세요.'
    case 'FK_PRODUCT_IN_USE':
      return '주문 내역이 있는 상품은 삭제할 수 없어요. 대신 ‘비공개’로 바꿔 주세요.'
    default:
      return e.message && e.message !== e.code ? e.message : `문제가 생겼어요. 잠시 후 다시 시도해 주세요. (${e.code})`
  }
}

interface PgLikeError {
  message?: string
  details?: string
  hint?: string
  code?: string
}

export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err
  if (err instanceof TypeError && /fetch/i.test(err.message)) return new AppError('NETWORK')
  if (err && typeof err === 'object') {
    const e = err as PgLikeError
    const msg = e.message ?? ''
    if (msg.includes('products_not_oversold')) return new AppError('products_not_oversold')
    if (e.code === '23503' || msg.includes('foreign key')) return new AppError('FK_PRODUCT_IN_USE')
    if (e.code === '42501' || msg.includes('permission denied') || msg.includes('row-level security'))
      return new AppError('FORBIDDEN')
    if (/^[A-Z_]+$/.test(msg)) return new AppError(msg, e.details ?? undefined, e.hint ?? undefined)
    if (/Failed to fetch|NetworkError/i.test(msg)) return new AppError('NETWORK')
    const a = new AppError('UNKNOWN')
    a.message = msg || 'UNKNOWN'
    return a
  }
  return new AppError('UNKNOWN')
}
