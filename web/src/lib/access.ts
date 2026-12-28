import { session } from './session'
import type { Account } from './types'

/**
 * What the signed-in person may open (BUILD_PLAN step 7). The owner may open
 * everything; staff only the boxes ticked for them. The server checks the same
 * on every request; this only keeps buttons and pages they cannot use out of
 * sight.
 */

export type Page = 'reminders' | 'print_jobs' | 'documents' | 'customers'

export type Action = 'view' | 'add' | 'edit' | 'delete'

export const PAGE_NAMES: Record<Page, string> = {
  reminders: 'Reminders',
  print_jobs: 'Print Jobs',
  documents: 'Documents',
  customers: 'Customers',
}

export function may(account: Account | null, page: Page, action: Action): boolean {
  if (account === null) {
    return false
  }
  return account.admin || (account.permissions ?? []).includes(`${page}:${action}`)
}

export function seesPrices(account: Account | null): boolean {
  return account !== null && (account.admin || account.canSeePrices === true)
}

/** Documents is all prices, so it needs "Can see prices" as well as View. */
export function mayOpen(account: Account | null, page: Page): boolean {
  return may(account, page, 'view') && (page !== 'documents' || seesPrices(account))
}

/** The word under the name in the top bar: Owner, or the staff preset. */
export function roleWord(account: Account): string {
  if (account.admin) {
    return 'Owner'
  }
  return { admin: 'Admin', staff: 'Staff', custom: 'Custom' }[account.preset ?? ''] ?? 'Staff'
}

/** The person signed in on this browser, for screens that hide what they cannot use. */
export function me(): Account | null {
  return session.account()
}
