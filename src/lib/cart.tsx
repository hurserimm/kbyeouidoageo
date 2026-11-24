import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export interface CartLine {
  product_id: string
  /** 옵션 상품이면 고른 옵션, 아니면 null */
  option_id: string | null
  quantity: number
}

/** 장바구니 한 줄의 고유 키 (상품 + 옵션) */
export const lineKey = (l: { product_id: string; option_id: string | null }) => `${l.product_id}:${l.option_id ?? ''}`

interface CartContextValue {
  lines: CartLine[]
  count: number
  add: (productId: string, optionId: string | null, quantity: number) => void
  setQuantity: (key: string, quantity: number) => void
  remove: (key: string) => void
  clear: () => void
}

const STORAGE_KEY = 'bogo-cart-v1'
const CartContext = createContext<CartContextValue | null>(null)

function load(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((l) => typeof l?.product_id === 'string' && Number.isInteger(l?.quantity) && l.quantity > 0)
      .map((l) => ({ product_id: l.product_id, option_id: typeof l.option_id === 'string' ? l.option_id : null, quantity: l.quantity }))
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines))
    } catch {
      /* 저장 불가 환경 (사생활 보호 모드 등) */
    }
  }, [lines])

  const add = useCallback((productId: string, optionId: string | null, quantity: number) => {
    const key = lineKey({ product_id: productId, option_id: optionId })
    setLines((prev) => {
      const found = prev.find((l) => lineKey(l) === key)
      if (found) return prev.map((l) => (lineKey(l) === key ? { ...l, quantity: l.quantity + quantity } : l))
      return [...prev, { product_id: productId, option_id: optionId, quantity }]
    })
  }, [])
  const setQuantity = useCallback((key: string, quantity: number) => {
    setLines((prev) => prev.map((l) => (lineKey(l) === key ? { ...l, quantity: Math.max(1, quantity) } : l)))
  }, [])
  const remove = useCallback((key: string) => {
    setLines((prev) => prev.filter((l) => lineKey(l) !== key))
  }, [])
  const clear = useCallback(() => setLines([]), [])

  const value = useMemo(
    () => ({ lines, count: lines.reduce((s, l) => s + l.quantity, 0), add, setQuantity, remove, clear }),
    [lines, add, setQuantity, remove, clear],
  )
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

// eslint-disable-next-line react/only-export-components
export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('CartProvider 가 필요합니다.')
  return ctx
}
