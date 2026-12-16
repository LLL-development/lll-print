import { useEffect, useRef } from 'react'
import { Button } from './Button'

/**
 * The app's own confirm popup, for a Yes/No question before a destructive
 * action, instead of the browser's own confirm box.
 */
export function Confirm({
  title,
  danger = false,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: {
  title: string
  danger?: boolean
  confirmLabel?: string
  /** The button that closes without doing it. "Keep job" reads better than "Cancel" next to "Cancel job". */
  cancelLabel?: string
  onConfirm: () => void
  onCancel: () => void
}) {
  const dialog = useRef<HTMLDivElement>(null)

  useEffect(() => {
    dialog.current?.focus()
  }, [])

  return (
    <div className="nq confirm">
      <div
        ref={dialog}
        className="dlg cbox"
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            onCancel()
          }
        }}
      >
        <p className="ctitle">{title}</p>
        <div className="cbtns">
          <Button variant="outline" onClick={onCancel}>{cancelLabel}</Button>
          <Button className={danger ? 'cdanger' : undefined} onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  )
}
