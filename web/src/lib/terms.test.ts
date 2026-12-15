import { describe, expect, it } from 'vitest'

import { invoiceTermsOf, quotationTermsOf, termsOf } from './terms'

const SHOP_TERMS = [
  'Custom printed items cannot be returned once production starts.',
  'Please check all sizes, artwork and quantities before paying.',
  'Quotations are valid for 30 days from the issue date.',
].join('\n')

describe('the shop terms on a page', () => {
  it('keeps every line of the owner\'s text when a quotation has no Valid until date', () => {
    expect(quotationTermsOf(SHOP_TERMS, null)).toEqual(termsOf(SHOP_TERMS))
  })

  it('hides the validity line when the quotation has its own Valid until date', () => {
    expect(quotationTermsOf(SHOP_TERMS, '2026-12-18')).toEqual([
      'Custom printed items cannot be returned once production starts.',
      'Please check all sizes, artwork and quantities before paying.',
    ])
  })

  it('still hides the validity line on the invoice', () => {
    expect(invoiceTermsOf(SHOP_TERMS)).not.toContain('Quotations are valid for 30 days from the issue date.')
  })
})
