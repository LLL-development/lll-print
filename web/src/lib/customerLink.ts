/** The page the customer opens for a sent quotation (`#/q/<token>`). */
export function customerLink(publicToken: string): string {
  return `${window.location.origin}${window.location.pathname}#/q/${publicToken}`
}
