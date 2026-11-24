import type { ComponentType, ReactNode } from 'react'

export function PageHead({
  icon: Icon,
  title,
  what,
  actions,
}: {
  icon: ComponentType<{ size?: number; strokeWidth?: number }>
  title: string
  what?: string
  actions?: ReactNode
}) {
  return (
    <div className="phead">
      <div className="title">
        <span className="ticon" aria-hidden="true"><Icon size={22} strokeWidth={2} /></span>
        <div>
          <h1>{title}</h1>
          {what !== undefined && <p>{what}</p>}
        </div>
      </div>
      {actions !== undefined && <div className="hact">{actions}</div>}
    </div>
  )
}
