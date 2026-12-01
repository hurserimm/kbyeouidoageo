import { useEffect, useRef } from 'react'

/**
 * 창(팝업 · 크게 보기)이 열려 있는 동안 키보드 단축키를 연결.
 * 예) useKeys(open, { Escape: close, ArrowRight: next })
 * lockScroll 이 true 면 열려 있는 동안 뒤 화면이 스크롤되지 않게 함.
 */
export function useKeys(active: boolean, keys: Partial<Record<string, () => void>>, lockScroll = false) {
  // 매번 새로 만들어지는 함수여도 다시 연결하지 않도록 최신 값을 ref 에 보관
  const ref = useRef(keys)
  useEffect(() => {
    ref.current = keys
  })

  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => ref.current[e.key]?.()
    window.addEventListener('keydown', onKey)
    if (lockScroll) document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      if (lockScroll) document.body.style.overflow = ''
    }
  }, [active, lockScroll])
}
