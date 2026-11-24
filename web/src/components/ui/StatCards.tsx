export interface Stat {
  label: string
  value: string
  sub?: string
  /** A small square before the label: hollow, or filled magenta for late or money due. */
  mark?: 'open' | 'due'
  /** Magenta for late or money due, grey for a figure that is still zero. */
  tone?: 'due' | 'zero'
  /** A small count beside the label, as Documents shows it. */
  count?: string
}

export function StatCards({
  label,
  stats,
  three = false,
}: {
  label?: string
  stats: Stat[]
  three?: boolean
}) {
  return (
    <ul className={three ? 'stats three' : 'stats'} aria-label={label}>
      {stats.map(stat => (
        <li key={stat.label} className="stat">
          <span className="slab">
            {stat.mark !== undefined && (
              <span className={stat.mark === 'due' ? 'mk due' : 'mk'} aria-hidden="true" />
            )}
            <span>{stat.label}</span>
            {stat.count !== undefined && <em>{stat.count}</em>}
          </span>
          <span className={stat.tone === undefined ? 'sval' : `sval ${stat.tone}`}>{stat.value}</span>
          {stat.sub !== undefined && <span className="ssub">{stat.sub}</span>}
        </li>
      ))}
    </ul>
  )
}
