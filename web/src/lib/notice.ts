/**
 * Asks for the one short notice after a save ("Q-0025 saved", "Payment saved").
 * The `<Notices />` piece in components/ui/Notice.tsx shows it and closes it
 * by itself after about three seconds.
 */

export type NoticeListener = (text: string) => void

export const noticeListeners = new Set<NoticeListener>()

export function notify(text: string): void {
  for (const listener of noticeListeners) {
    listener(text)
  }
}
