/**
 * The terms on an invoice: the shop's terms without the line about how long a
 * quotation is valid, which says nothing once the order is confirmed.
 */
export function invoiceTermsOf(terms: string | null | undefined): string[] {
  return termsOf(terms).filter(line => !/^quotations? (are|is) valid\b/i.test(line))
}

/** The shop's terms from Settings, one per line, blank lines left out. */
export function termsOf(terms: string | null | undefined): string[] {
  return (terms ?? '').split('\n').map(line => line.trim()).filter(line => line !== '')
}
