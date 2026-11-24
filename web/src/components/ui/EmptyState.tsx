import type { ReactNode } from 'react'

export function EmptyState({
  title,
  inset = false,
  children,
}: {
  title?: string
  /** Inside a sheet the dashed box keeps a margin from the sheet's edge. */
  inset?: boolean
  children: ReactNode
}) {
  return (
    <div className={inset ? 'empty inset' : 'empty'}>
      {title !== undefined && <h2>{title}</h2>}
      <p>{children}</p>
    </div>
  )
}
