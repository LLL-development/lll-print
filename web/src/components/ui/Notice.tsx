import { useEffect, useState } from 'react'

import { noticeListeners, type NoticeListener } from '../../lib/notice'

/**
 * One short notice after something is saved ("Q-0025 saved", "Payment saved"),
 * shown at the bottom of the screen and closed by itself after about three
 * seconds. One shared piece, so every screen says it the same way.
 *
 * <p>Any screen calls `notify(...)` from lib/notice; the one `<Notices />` in the app shows it.
 */

const SHOWN_FOR_MS = 3000

export function Notices() {
  const [shown, setShown] = useState<{ text: string; key: number } | null>(null)

  useEffect(() => {
    const listener: NoticeListener = text => setShown(now => ({ text, key: (now?.key ?? 0) + 1 }))
    noticeListeners.add(listener)
    return () => {
      noticeListeners.delete(listener)
    }
  }, [])

  useEffect(() => {
    if (shown === null) {
      return
    }
    const timer = window.setTimeout(() => setShown(null), SHOWN_FOR_MS)
    return () => window.clearTimeout(timer)
  }, [shown])

  return (
    <div className="toast-at" aria-live="polite">
      {shown !== null && <p key={shown.key} className="toast" role="status">{shown.text}</p>}
    </div>
  )
}
