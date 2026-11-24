/** The shop's terms from Settings, one per line, blank lines left out. */
export function termsOf(terms: string | null | undefined): string[] {
  return (terms ?? '').split('\n').map(line => line.trim()).filter(line => line !== '')
}
