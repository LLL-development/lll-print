/**
 * A Malaysian number as WhatsApp wants it: no spaces, no leading nought, the
 * country code in front. The same rule as Documents' own row link.
 */
export function whatsAppLink(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  const international = digits.startsWith('0') ? `60${digits.slice(1)}` : digits
  return `https://wa.me/${international}`
}

/** A WhatsApp chat that opens with the message already typed. */
export function whatsAppWith(phone: string, message: string): string {
  return `${whatsAppLink(phone)}?text=${encodeURIComponent(message)}`
}

function hello(name: string | null): string {
  return name === null || name.trim() === '' ? '' : ` ${name.trim()}`
}

/** Malay first, then English, with the customer's own link. */
export function quotationMessage(name: string | null, number: string, link: string): string {
  return [
    `Salam${hello(name)}, ini sebut harga ${number} untuk pesanan anda: ${link}`,
    '',
    `Hi${hello(name)}, here is quotation ${number} for your order: ${link}`,
  ].join('\n')
}

export function invoiceMessage(name: string | null, number: string, link: string): string {
  return [
    `Salam${hello(name)}, ini invois ${number} untuk pesanan anda: ${link}`,
    '',
    `Hi${hello(name)}, here is invoice ${number} for your order: ${link}`,
  ].join('\n')
}

export function trackingMessage(name: string | null, number: string, link: string): string {
  return [
    `Salam${hello(name)}, semak status pesanan ${number} di sini: ${link}`,
    '',
    `Hi${hello(name)}, you can follow order ${number} here: ${link}`,
  ].join('\n')
}

/** The customer's reply from their quotation page: they agree to it. */
export function agreeMessage(number: string): string {
  return `Salam, saya setuju quotation ${number}.\n\nHi, I agree to quotation ${number}.`
}

/** No document yet: a greeting only. */
export function greetingMessage(name: string | null): string {
  return `Salam${hello(name)}, ini LLL Print.\n\nHi${hello(name)}, this is LLL Print.`
}
