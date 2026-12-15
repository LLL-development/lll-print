/**
 * The terms on an invoice: the shop's terms without the line about how long a
 * quotation is valid, which says nothing once the order is confirmed.
 */
export function invoiceTermsOf(terms: string | null | undefined): string[] {
  return termsOf(terms).filter(line => !SAYS_HOW_LONG_A_QUOTATION_IS_VALID.test(line))
}

/**
 * The terms on a customer quotation. When the quotation has its own Valid until
 * date, the shop's general line about how long quotations are valid is left
 * out, so the page never shows two different validity periods. The owner's
 * text in Settings is not changed.
 */
export function quotationTermsOf(terms: string | null | undefined, validUntil: string | null): string[] {
  return validUntil === null ? termsOf(terms) : invoiceTermsOf(terms)
}

const SAYS_HOW_LONG_A_QUOTATION_IS_VALID = /^quotations? (are|is) valid\b/i

/** The shop's terms from Settings, one per line, blank lines left out. */
export function termsOf(terms: string | null | undefined): string[] {
  return (terms ?? '').split('\n').map(line => line.trim()).filter(line => line !== '')
}
