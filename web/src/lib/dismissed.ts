import { useSyncExternalStore } from 'react'

/**
 * The reminder cards dismissed since the page was loaded. Shared by the
 * Reminders screen and the count beside Reminders in the menu, so a Dismiss
 * lowers the count straight away. Nothing is kept on the server, so a reload
 * brings every card back.
 */

let dismissed: readonly number[] = []
const listeners = new Set<() => void>()

function tell() {
  listeners.forEach(listener => listener())
}

export function dismiss(orderId: number) {
  if (!dismissed.includes(orderId)) {
    dismissed = [...dismissed, orderId]
    tell()
  }
}

export function showDismissed() {
  if (dismissed.length > 0) {
    dismissed = []
    tell()
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useDismissed(): readonly number[] {
  return useSyncExternalStore(subscribe, () => dismissed)
}
