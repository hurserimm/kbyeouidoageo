import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export interface CartLine {
  product_id: string
  quantity: number
}

interface CartContextValue {
  lines: CartLine[]
  count: number
  add: (productId: string, quantity: number) => void
  setQuantity: (productId: string, quantity: number) => void
  remove: (productId: string) => void
  clear: () => void
}

const STORAGE_KEY = 'bogo-cart-v1'
const CartContext = createContext<CartContextValue | null>(null)

function load(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (l): l is CartLine =>
        typeof l?.product_id === 'string' && Number.isInteger(l?.quantity) && l.quantity > 0,
    )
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

  const add = useCallback((productId: string, quantity: number) => {
    setLines((prev) => {
      const found = prev.find((l) => l.product_id === productId)
      if (found) return prev.map((l) => (l.product_id === productId ? { ...l, quantity: l.quantity + quantity } : l))
      return [...prev, { product_id: productId, quantity }]
    })
  }, [])
  const setQuantity = useCallback((productId: string, quantity: number) => {
    setLines((prev) => prev.map((l) => (l.product_id === productId ? { ...l, quantity: Math.max(1, quantity) } : l)))
  }, [])
  const remove = useCallback((productId: string) => {
    setLines((prev) => prev.filter((l) => l.product_id !== productId))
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
