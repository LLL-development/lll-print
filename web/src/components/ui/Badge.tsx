import type { ReactNode } from 'react'

/** A plain bordered pill. Magenta only for late, urgent or money due. */
export function Badge({ tone, children }: { tone?: 'due' | 'quiet' | 'solid'; children: ReactNode }) {
  return <span className={tone === undefined ? 'badge' : `badge ${tone}`}>{children}</span>
}

/** A state written with a small square in front of it. */
export function StatusMark({ tone, children }: { tone?: 'due' | 'plain'; children: ReactNode }) {
  return <span className={tone === undefined ? 'st' : `st ${tone}`}>{children}</span>
}
