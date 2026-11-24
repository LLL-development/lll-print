export interface Stat {
  label: string
  value: string
  sub?: string
  /** Late or money due: a small magenta square and a magenta number. */
  due?: boolean
}

export function StatCards({
  label,
  stats,
  columns = 4,
}: {
  label?: string
  stats: Stat[]
  /** How many cards sit in one row on a wide screen. */
  columns?: 3 | 4
}) {
  return (
    <ul className={columns === 4 ? 'stats' : `stats c${columns}`} aria-label={label}>
      {stats.map(stat => (
        <li key={stat.label} className="stat">
          <span className="slab">
            {stat.due === true && <span className="mk" aria-hidden="true" />}
            {stat.label}
          </span>
          <span className={stat.due === true ? 'sval due' : 'sval'}>{stat.value}</span>
          {stat.sub !== undefined && <span className="ssub">{stat.sub}</span>}
        </li>
      ))}
    </ul>
  )
}
