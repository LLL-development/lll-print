import { MALAYSIA_TIME_ZONE } from './dates'

/**
 * The Confirm order popup's own arithmetic, kept here so it can be tested.
 *
 * <p>This only fills the boxes and shows the balance while typing. The server
 * checks the deposit against the quotation's own total and works the balance
 * out again, so nothing here decides what is owed.
 */

/** The default deposit. Hard-coded until Settings has a deposit % (build step 6). */
export const DEPOSIT_PERCENT = 50

/** How long a job has, by default, from the day it is confirmed. */
export const DAYS_TO_DUE = 7

/** 50% of RM 640.00 is RM 320.00. Rounded to the nearest sen. */
export function depositFor(totalSen: number, percent: number = DEPOSIT_PERCENT): number {
  return Math.round((totalSen * percent) / 100)
}

/** What is still to collect after the deposit. Never below zero. */
export function balanceAfter(totalSen: number, depositSen: number): number {
  return Math.max(0, totalSen - depositSen)
}

const shopDay = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: MALAYSIA_TIME_ZONE,
})

/** Today in the shop, plus some days, as "2026-11-30" for a date box. */
export function shopDayPlus(today: Date, days: number): string {
  const [year, month, day] = shopDay.format(today).split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}
