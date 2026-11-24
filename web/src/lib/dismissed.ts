import { useSyncExternalStore } from 'react'

/**
 * The reminder cards dismissed since the page was loaded. Shared by the
 * Reminders screen and the count beside Reminders in the menu, so a Dismiss
 * lowers the count straight away. Nothing is kept on the server, so a reload
 * brings every card back.
 *
 * <p>Each card has a key naming what it is about: "q1" for quotation 1, "j7"
 * for job 7, "i4" for invoice 4.
 */

let dismissed: readonly string[] = []
const listeners = new Set<() => void>()

function tell() {
  listeners.forEach(listener => listener())
}

export function dismiss(key: string) {
  if (!dismissed.includes(key)) {
    dismissed = [...dismissed, key]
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

export function useDismissed(): readonly string[] {
  return useSyncExternalStore(subscribe, () => dismissed)
}
