import { describe, expect, it } from 'vitest'

/**
 * Every icon-only button or link needs a hover name: a title, and an
 * aria-label with the same words, so mouse users and screen readers both know
 * what it does. This reads every screen and component, so a new icon button
 * without a title fails here.
 */
const sources = import.meta.glob(['../**/*.tsx', '!../**/*.test.tsx'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

// A <button> or <a> whose only content is one icon (a capitalised component
// such as <Pencil ... />), with nothing else inside.
const ICON_ONLY = /<(button|a)\b((?:[^>"'{]|"[^"]*"|'[^']*'|\{(?:[^{}]|\{[^{}]*\})*\})*)>\s*<[A-Z]\w*\b[^>]*\/>\s*<\/\1>/g

function attribute(tag: string, name: string): string | null {
  const found = tag.match(new RegExp(`\\b${name}=(?:"([^"]*)"|\\{([^}]*)\\})`))
  return found === null ? null : (found[1] ?? found[2])
}

function iconOnlyWithoutTitle(): string[] {
  const missing: string[] = []
  for (const [file, text] of Object.entries(sources)) {
    for (const match of text.matchAll(ICON_ONLY)) {
      const tag = match[2]
      const title = attribute(tag, 'title')
      const label = attribute(tag, 'aria-label')
      if (title === null || label === null || title !== label) {
        const line = text.slice(0, match.index).split('\n').length
        missing.push(`${file.replace('../', 'src/')}:${line}`)
      }
    }
  }
  return missing
}

describe('icon-only buttons and links', () => {
  it('finds the screens to check', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(20)
  })

  it('all have a title that matches their aria-label', () => {
    expect(iconOnlyWithoutTitle()).toEqual([])
  })

  it('catches one that has no title', () => {
    const text = '<button type="button" className="ibtn" aria-label="Close" onClick={close}>\n  <X size={20} />\n</button>'
    expect([...text.matchAll(ICON_ONLY)]).toHaveLength(1)
    expect(attribute([...text.matchAll(ICON_ONLY)][0][2], 'title')).toBeNull()
  })
})
