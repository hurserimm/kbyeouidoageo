import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { isExternal, safeTo, type ButtonStyle } from '../lib/pages'

export const BUTTON_CLASS: Record<ButtonStyle, string> = {
  primary: 'btn-primary',
  ghost: 'btn-ghost',
  sun: 'btn-sun',
}

/** 사이트 안 주소는 화면 전환, 다른 사이트는 새 탭으로 여는 링크 */
export function SmartLink({ to, className, children }: { to: string; className?: string; children: ReactNode }) {
  const href = safeTo(to)
  if (isExternal(href))
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    )
  return (
    <Link to={href} className={className}>
      {children}
    </Link>
  )
}

/** 메뉴용: 지금 보고 있는 화면이면 강조 */
export function SmartNavLink({ to, className, children }: { to: string; className: (active: boolean) => string; children: ReactNode }) {
  const href = safeTo(to)
  if (isExternal(href))
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className(false)}>
        {children}
      </a>
    )
  return (
    <NavLink to={href} end={href === '/'} className={({ isActive }) => className(isActive)}>
      {children}
    </NavLink>
  )
}
