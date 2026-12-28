import type { CustomerDetails } from './types'

/**
 * What is wrong with a customer before it is sent, by field, so the form can
 * say it beside the box. The server makes the same checks and answers with
 * the same field names, so its answer is shown the same way.
 */
export type CustomerProblems = Partial<Record<'name' | 'phone' | 'email', string>>

/** Digits with spaces, dashes, brackets or a +, and 9 to 15 digits in all. */
export function looksLikeAPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '').length
  return /^[0-9+\-() ]+$/.test(phone) && digits >= 9 && digits <= 15
}

export function looksLikeAnEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}

export function customerProblems(details: CustomerDetails): CustomerProblems {
  const problems: CustomerProblems = {}
  if (details.name.trim() === '') {
    problems.name = 'Type the customer’s name.'
  }
  if (details.phone !== null && !looksLikeAPhone(details.phone)) {
    problems.phone = 'Type a phone number, e.g. 012 345 6789.'
  }
  if (details.email !== null && !looksLikeAnEmail(details.email)) {
    problems.email = 'Type an email like name@example.com.'
  }
  if (details.phone === null && details.email === null) {
    problems.phone = 'Type a phone number or an email address.'
  }
  return problems
}
