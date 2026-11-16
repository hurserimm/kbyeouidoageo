import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { IS_DEMO } from './config'
import { applyTheme, DEFAULT_SETTINGS, fetchSiteSettings, type SiteSettings } from './siteSettings'

// ---------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------
interface SiteContextValue {
  settings: SiteSettings
  /** 설정 테이블이 아직 없음 (SQL 미실행) */
  missing: boolean
  reload: () => void
  /** 관리자 미리보기: 저장 전 설정을 화면에 바로 반영 */
  preview: (s: SiteSettings | null) => void
}

const SiteContext = createContext<SiteContextValue>({
  settings: DEFAULT_SETTINGS,
  missing: false,
  reload: () => {},
  preview: () => {},
})

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState<SiteSettings | null>(IS_DEMO ? DEFAULT_SETTINGS : null)
  const [previewing, setPreviewing] = useState<SiteSettings | null>(null)
  const [missing, setMissing] = useState(false)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (IS_DEMO) return
    let alive = true
    // 느린 네트워크에서도 화면이 멈추지 않도록 3초 후 기본값으로 먼저 표시
    const timer = setTimeout(() => alive && setLoaded((v) => v ?? DEFAULT_SETTINGS), 3000)
    fetchSiteSettings()
      .then((s) => alive && (setLoaded(s), setMissing(false)))
      .catch(() => alive && (setLoaded((v) => v ?? DEFAULT_SETTINGS), setMissing(true)))
      .finally(() => clearTimeout(timer))
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [tick])

  const settings = previewing ?? loaded ?? DEFAULT_SETTINGS
  useEffect(() => {
    applyTheme(settings)
    document.title = settings.eventName
  }, [settings])

  const reload = useCallback(() => setTick((t) => t + 1), [])

  if (!loaded) return <div className="min-h-dvh bg-cream" aria-busy="true" />
  return (
    <SiteContext.Provider value={{ settings, missing, reload, preview: setPreviewing }}>{children}</SiteContext.Provider>
  )
}

// eslint-disable-next-line react/only-export-components
export const useSite = () => useContext(SiteContext)
