/**
 * Only what the grid reads, so it serves both the shop's own copy of an order
 * and the customer's, which deliberately carries no internal keys.
 */
export type GridGroup = {
  neck: { name: string | null } | null
  sleeve: { name: string | null } | null
  note: string | null
  sizes: { name: string | null; quantity: number; note: string | null }[]
}

/**
 * Every garment group and every size in one grid, read across.
 *
 * <p>Sizes run across the top and each garment group is a row, so five groups
 * and twenty size entries can be taken in at a glance instead of as five
 * separate tables down the page.
 *
 * <p>The only number worked out here is a count of pieces, from the very
 * quantities printed in the same row, so it cannot disagree with what is on
 * the screen. **No money is worked out anywhere in the browser.** Every price
 * and every total comes from the server.
 */
export default function SizeGrid({ groups }: { groups: GridGroup[] }) {
  const rowNames = namesFor(groups)
  const sizeNames: string[] = []
  for (const group of groups) {
    for (const size of group.sizes) {
      if (size.name !== null && !sizeNames.includes(size.name)) {
        sizeNames.push(size.name)
      }
    }
  }

  if (sizeNames.length === 0) {
    return <p className="quiet">No sizes typed yet.</p>
  }

  const named: { group: string; size: string; note: string }[] = []
  groups.forEach((group, at) => {
    for (const size of group.sizes) {
      if (size.note !== null && size.note !== '') {
        named.push({ group: rowNames[at], size: size.name ?? '', note: size.note })
      }
    }
  })

  return (
    <>
      <div className="grid-scrolls">
        <table className="size-grid">
          <thead>
            <tr>
              <th scope="col">Garment</th>
              {sizeNames.map(name => (
                <th scope="col" className="count" key={name}>{name}</th>
              ))}
              <th scope="col" className="count">Pieces</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group, at) => {
              const byName = new Map<string, number>()
              for (const size of group.sizes) {
                if (size.name !== null) {
                  byName.set(size.name, (byName.get(size.name) ?? 0) + size.quantity)
                }
              }
              let pieces = 0
              for (const quantity of byName.values()) pieces += quantity
              return (
                <tr key={at}>
                  <th scope="row">{rowNames[at]}</th>
                  {sizeNames.map(name => (
                    <td className="count" key={name}>
                      {byName.has(name) ? byName.get(name) : <span className="quiet">—</span>}
                    </td>
                  ))}
                  <td className="count strong">{pieces}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {named.length > 0 && (
        <div className="named-list">
          <h3>Names and numbers</h3>
          <ul className="plain">
            {named.map((one, at) => (
              <li key={at}>
                <span className="quiet">{one.group}, {one.size} — </span>{one.note}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

/**
 * What to call a row. Three groups can be Roundneck, Short sleeve, so a
 * repeat is numbered rather than printed three times the same.
 */
function namesFor(groups: GridGroup[]): string[] {
  const plain = groups.map((group, at) => {
    const parts = [group.neck?.name, group.sleeve?.name].filter(Boolean)
    return parts.length > 0 ? parts.join(', ') : `Garment ${at + 1}`
  })
  const seen = new Map<string, number>()
  const total = new Map<string, number>()
  for (const name of plain) total.set(name, (total.get(name) ?? 0) + 1)
  return plain.map(name => {
    if ((total.get(name) ?? 0) < 2) return name
    const next = (seen.get(name) ?? 0) + 1
    seen.set(name, next)
    return `${name} (${next})`
  })
}
