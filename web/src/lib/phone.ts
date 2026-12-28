/**
 * A Malaysian phone number written the same way everywhere, as the saved
 * sample numbers are: "019-000 0000", "011-2345 0098", "03-8765 4321".
 * Only how it reads changes; the number is kept as it was typed.
 */
export function formatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  // Mobile: 01X, then 3+4 digits (10 in all) or 4+4 (11 in all).
  if (digits.startsWith('01') && (digits.length === 10 || digits.length === 11)) {
    const rest = digits.slice(3)
    const split = rest.length - 4
    return `${digits.slice(0, 3)}-${rest.slice(0, split)} ${rest.slice(split)}`
  }
  // Klang Valley landline: 03, then 4+4 digits.
  if (digits.startsWith('03') && digits.length === 10) {
    return `03-${digits.slice(2, 6)} ${digits.slice(6)}`
  }
  return phone
}
