import type { ReactNode } from 'react'

export function PageHead({
  title,
  what,
  actions,
}: {
  title: string
  what?: string
  actions?: ReactNode
}) {
  return (
    <div className="phead">
      <div className="title">
        <h1>{title}</h1>
        {what !== undefined && <p>{what}</p>}
      </div>
      {actions !== undefined && <div className="hact">{actions}</div>}
    </div>
  )
}
