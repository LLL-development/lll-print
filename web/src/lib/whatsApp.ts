/**
 * A Malaysian number as WhatsApp wants it: no spaces, no leading nought, the
 * country code in front. The same rule as Documents' own row link.
 */
export function whatsAppLink(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  const international = digits.startsWith('0') ? `60${digits.slice(1)}` : digits
  return `https://wa.me/${international}`
}
