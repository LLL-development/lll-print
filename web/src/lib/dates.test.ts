import { describe, expect, it } from 'vitest'
import { formatCalendarDate, formatMalaysiaDate, formatMalaysiaDateTime } from './dates'

describe('formatCalendarDate', () => {
  it('writes a calendar day the way the boards do', () => {
    expect(formatCalendarDate('2026-10-05')).toBe('5 Oct 2026')
    expect(formatCalendarDate('2026-11-23')).toBe('23 Nov 2026')
  })
})

describe('formatMalaysiaDate', () => {
  it('formats a date in dd/mm/yyyy', () => {
    expect(formatMalaysiaDate('2026-03-15T00:00:00Z')).toBe('15/03/2026')
  })

  it('uses Malaysia time zone across midnight', () => {
    // 17:00 UTC = 01:00 the next day in Asia/Kuala_Lumpur (UTC+8)
    expect(formatMalaysiaDate('2026-11-21T17:00:00Z')).toBe('22/11/2026')
  })
})

describe('formatMalaysiaDateTime', () => {
  it('includes hours and minutes in 24-hour format', () => {
    expect(formatMalaysiaDateTime('2026-03-15T09:30:00Z')).toBe('15/03/2026, 17:30')
  })

  it('uses Malaysia time zone across midnight', () => {
    expect(formatMalaysiaDateTime('2026-11-21T17:00:00Z')).toBe('22/11/2026, 01:00')
  })
})
