import type { ReactNode } from 'react'
import './Button.scss'
import './Menu.scss'

export default function Menu({ label, icon, iconOnly = false, panelClassName, children }: {
  label: string
  icon: ReactNode
  iconOnly?: boolean
  panelClassName?: string
  children: ReactNode
}) {
  const panelClasses = panelClassName
    ? `menu-items ${panelClassName}`
    : 'menu-items'
  return (
    <details
      className="menu"
      onClick={(event) => {
        if (event.target instanceof Element && event.target.closest('button:not(:disabled)')) {
          event.currentTarget.open = false
          event.currentTarget.querySelector('summary')?.focus()
        }
      }}
    >
      <summary className={iconOnly ? 'icon-button' : 'button'} aria-label={iconOnly ? label : undefined}>
        {icon}
        {!iconOnly && label}
      </summary>
      <div className={panelClasses}>
        {children}
      </div>
    </details>
  )
}
