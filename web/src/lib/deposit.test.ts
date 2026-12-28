import { describe, expect, it } from 'vitest'

import { balanceAfter, depositFor, shopDayPlus } from './deposit'

describe('the Confirm order deposit', () => {
  it('is 50% of the quotation total by default', () => {
    expect(depositFor(64000)).toBe(32000)
  })

  it('rounds half a sen to the nearest sen', () => {
    expect(depositFor(64001)).toBe(32001)
  })

  it('leaves the rest as the balance, never below zero', () => {
    expect(balanceAfter(64000, 32000)).toBe(32000)
    expect(balanceAfter(64000, 0)).toBe(64000)
    expect(balanceAfter(64000, 70000)).toBe(0)
  })

  it('sets the due date a week from the shop\'s today', () => {
    // 23 Nov 2026, 9 in the morning in Kuala Lumpur.
    expect(shopDayPlus(new Date('2026-11-23T01:00:00Z'), 7)).toBe('2026-11-30')
  })

  it('counts the shop\'s day, not the computer\'s, late at night', () => {
    // 30 Nov 2026, 11 at night in Kuala Lumpur, still 30 Nov in UTC.
    expect(shopDayPlus(new Date('2026-11-30T15:00:00Z'), 7)).toBe('2026-12-07')
    // 1 Dec 2026, 1 in the morning in Kuala Lumpur, still 30 Nov in UTC.
    expect(shopDayPlus(new Date('2026-11-30T17:00:00Z'), 0)).toBe('2026-12-01')
  })
})
