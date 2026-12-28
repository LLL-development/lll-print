import { shopDayPlus } from './deposit'
import type { Order } from './types'

/**
 * Who the shop has to chase. One rule, used by the Reminders screen and the
 * count beside Reminders in the menu, so the two can never disagree.
 *
 * <p>An order needs chasing when it was sent and not answered, or when it is
 * still a draft and its wanted date has already passed.
 */

/** Whole days from today in the shop (Malaysia, like the server) to a day, whatever the browser's zone. */
function daysUntil(isoDate: string | null, today: Date): number | null {
  if (isoDate === null) {
    return null
  }
  const day = Date.parse(`${isoDate}T00:00:00Z`)
  if (Number.isNaN(day)) {
    return null
  }
  return Math.round((day - Date.parse(`${shopDayPlus(today, 0)}T00:00:00Z`)) / 86_400_000)
}

/** Whole days until the customer wants it. Negative means the day has passed. */
export function daysLeft(order: Order, today: Date): number | null {
  return daysUntil(order.dateWanted, today)
}

export function isOverdue(order: Order, today: Date): boolean {
  const left = daysLeft(order, today)
  return left !== null && left < 0
}

/** A sent quote whose valid-until day has passed, the same test the server uses. */
export function quoteExpired(order: Order, today: Date): boolean {
  if (order.state !== 'sent') {
    return false
  }
  const left = daysUntil(order.validUntil, today)
  return left !== null && left < 0
}

export function needsChasing(order: Order, today: Date): boolean {
  if (order.state === 'sent') {
    return true
  }
  return order.state === 'draft' && isOverdue(order, today)
}
