import type { ReactNode } from 'react'

export function Sheet({
  title,
  what,
  action,
  className,
  children,
}: {
  title?: string
  what?: string
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section className={className === undefined ? 'sheet' : `sheet ${className}`}>
      {title !== undefined && (
        <div className="shead">
          <div className="t">
            <h2>{title}</h2>
            {what !== undefined && <p>{what}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
