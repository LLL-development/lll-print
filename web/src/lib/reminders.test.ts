import { describe, expect, it } from 'vitest'

import { daysLeft, quoteExpired } from './reminders'
import type { Order } from './types'

/**
 * Days are the shop's (Malaysia), like the server's, not the browser's own.
 * 16:30 UTC on 23 Nov is already 00:30 on 24 Nov in the shop.
 */
const justAfterMidnightInTheShop = new Date('2026-11-23T16:30:00Z')

const sent = (validUntil: string, dateWanted: string | null = null) =>
  ({ state: 'sent', validUntil, dateWanted }) as Order

describe('reminder days', () => {
  it('counts from the shop’s day, whatever zone the browser is in', () => {
    expect(quoteExpired(sent('2026-11-23'), justAfterMidnightInTheShop)).toBe(true)
    expect(quoteExpired(sent('2026-11-24'), justAfterMidnightInTheShop)).toBe(false)
    expect(daysLeft(sent('2026-11-24', '2026-11-30'), justAfterMidnightInTheShop)).toBe(6)
  })
})
