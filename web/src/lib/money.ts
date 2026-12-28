/**
 * Money on the screen.
 *
 * The server keeps every amount as a whole number of sen, so the dot is put in
 * here and nowhere else. RM 1,734.00 arrives as 173400.
 */

const RINGGIT = new Intl.NumberFormat('en-MY', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** 173400 becomes "RM 1,734.00". A free option shows as RM 0.00, never hidden. */
export function ringgit(sen: number): string {
  const negative = sen < 0
  const amount = RINGGIT.format(Math.abs(sen) / 100)
  return negative ? `- RM ${amount}` : `RM ${amount}`
}

/** "17.50" typed into a box becomes 1750 sen. Anything unreadable becomes 0. */
export function senFromTyped(typed: string): number {
  const cleaned = typed.replace(/[^0-9.-]/g, '').trim()
  if (cleaned === '' || cleaned === '-' || cleaned === '.') {
    return 0
  }
  if (!Number.isFinite(Number(cleaned))) {
    return 0
  }
  // Shifted by the decimal point in the text itself: 1.005 * 100 is
  // 100.49999... in floating point and would round down to RM 1.00.
  return Math.round(Number(`${cleaned}e2`))
}

/** 1750 sen becomes "17.50", for putting back into a box to be edited. */
export function typedFromSen(sen: number): string {
  return (sen / 100).toFixed(2)
}
