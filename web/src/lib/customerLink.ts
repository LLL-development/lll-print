function linkTo(kind: 'q' | 'i' | 't', publicToken: string): string {
  return `${window.location.origin}${window.location.pathname}#/${kind}/${publicToken}`
}

/** The page the customer opens for a sent quotation (`#/q/<token>`). */
export function customerLink(publicToken: string): string {
  return linkTo('q', publicToken)
}

/** The customer's invoice (`#/i/<token>`). */
export function invoiceLink(publicToken: string): string {
  return linkTo('i', publicToken)
}

/** The customer's tracking page (`#/t/<token>`). */
export function trackingLink(publicToken: string): string {
  return linkTo('t', publicToken)
}
