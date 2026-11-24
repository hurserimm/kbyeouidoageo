// 이 기기에서 주문한 주문번호만 기억 (이름/확인번호는 저장하지 않음)
const KEY = 'bogo-my-orders-v1'

export function rememberOrder(orderNo: string) {
  try {
    const list = getRememberedOrders().filter((o) => o !== orderNo)
    localStorage.setItem(KEY, JSON.stringify([orderNo, ...list].slice(0, 10)))
  } catch {
    /* noop */
  }
}

export function getRememberedOrders(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** 이 기기에 기억된 주문번호 모두 지우기 (여러 보호자가 함께 쓰는 기기용) */
export function clearRememberedOrders() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* noop */
  }
}
