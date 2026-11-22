export const MALAYSIA_LOCALE = 'en-MY'
export const MALAYSIA_TIME_ZONE = 'Asia/Kuala_Lumpur'

const dateFormatter = new Intl.DateTimeFormat(MALAYSIA_LOCALE, {
  day: '2-digit', month: '2-digit', year: 'numeric', timeZone: MALAYSIA_TIME_ZONE,
})

const dateTimeFormatter = new Intl.DateTimeFormat(MALAYSIA_LOCALE, {
  day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  hour12: false, timeZone: MALAYSIA_TIME_ZONE,
})

export function formatMalaysiaDate(value: Date | string | number) {
  return dateFormatter.format(new Date(value))
}

export function formatMalaysiaDateTime(value: Date | string | number) {
  return dateTimeFormatter.format(new Date(value))
}
