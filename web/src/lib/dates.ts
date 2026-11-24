export const MALAYSIA_LOCALE = 'en-MY'
export const MALAYSIA_TIME_ZONE = 'Asia/Kuala_Lumpur'

const dateFormatter = new Intl.DateTimeFormat(MALAYSIA_LOCALE, {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: MALAYSIA_TIME_ZONE,
})

const dateTimeFormatter = new Intl.DateTimeFormat(MALAYSIA_LOCALE, {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  hour12: false, timeZone: MALAYSIA_TIME_ZONE,
})

const calendarFormatter = new Intl.DateTimeFormat(MALAYSIA_LOCALE, {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
})

/**
 * A calendar day the server sends as "2026-10-05", written "5 Oct 2026".
 * It is a day, not a moment, so no time zone can move it.
 */
export function formatCalendarDate(isoDate: string) {
  return calendarFormatter.format(new Date(`${isoDate}T00:00:00Z`))
}

export function formatMalaysiaDate(value: Date | string | number) {
  return dateFormatter.format(new Date(value))
}

export function formatMalaysiaDateTime(value: Date | string | number) {
  return dateTimeFormatter.format(new Date(value))
}

const dayFormatter = new Intl.DateTimeFormat(MALAYSIA_LOCALE, {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: MALAYSIA_TIME_ZONE,
})

/** A moment, written as its day in Malaysia: "28 Oct 2026". */
export function formatMalaysiaDay(value: Date | string | number) {
  return dayFormatter.format(new Date(value))
}
