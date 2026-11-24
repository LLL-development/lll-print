import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'

export function Modal({
  title,
  what,
  onClose,
  footer,
  children,
}: {
  title: string
  what?: string
  onClose: () => void
  footer?: ReactNode
  children: ReactNode
}) {
  const titleId = useId()
  const dialog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    dialog.current?.focus()
  }, [])

  return (
    <div className="nq">
      <div
        ref={dialog}
        className="dlg"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            onClose()
          }
        }}
      >
        <div className="dh">
          <div>
            <h1 id={titleId}>{title}</h1>
            {what !== undefined && <p>{what}</p>}
          </div>
          <button type="button" className="x" title="Close" aria-label="Close" onClick={onClose}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
        <div className="db">{children}</div>
        {footer !== undefined && <div className="df">{footer}</div>}
      </div>
    </div>
  )
}
