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

interface StyleRow {
  name: string
  bySize: Map<string, number>
  pieces: number
}

/**
 * The board's "Size & quantity" table (canvas-F CustomerQuote.html): a row
 * per style, the sizes across the top, totals down the right and along the
 * foot.
 *
 * <p>Garment groups with the same collar, sleeve and note are one style, so
 * three "Roundneck Short sleeve" groups read as one row, as on the board.
 *
 * <p>The only numbers worked out here are counts of pieces, from the very
 * quantities printed in the same table, so they cannot disagree with what is
 * on the screen. **No money is worked out anywhere in the browser.**
 */
export default function SizeGrid({ groups }: { groups: GridGroup[] }) {
  const sizeNames: string[] = []
  const styles: StyleRow[] = []

  for (const group of groups) {
    const name = styleName(group)
    let style = styles.find(one => one.name === name)
    if (style === undefined) {
      style = { name, bySize: new Map(), pieces: 0 }
      styles.push(style)
    }
    for (const size of group.sizes) {
      if (size.name === null) {
        continue
      }
      if (!sizeNames.includes(size.name)) {
        sizeNames.push(size.name)
      }
      style.bySize.set(size.name, (style.bySize.get(size.name) ?? 0) + size.quantity)
      style.pieces += size.quantity
    }
  }

  if (sizeNames.length === 0) {
    return <p className="note">No sizes yet.</p>
  }

  const named = groups.flatMap(group =>
    group.sizes
      .filter(size => size.note !== null && size.note.trim() !== '')
      .map(size => ({ style: styleName(group), size: size.name ?? '', note: size.note ?? '' })))

  const sizeTotal = (size: string) => styles.reduce((sum, style) => sum + (style.bySize.get(size) ?? 0), 0)
  const allPieces = styles.reduce((sum, style) => sum + style.pieces, 0)

  return (
    <>
      <div className="szscroll">
        <table>
          <thead>
            <tr>
              <th scope="col" className="left">Style</th>
              {sizeNames.map(name => <th scope="col" key={name}>{name}</th>)}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {styles.map(style => (
              <tr key={style.name}>
                <th scope="row">{style.name}</th>
                {sizeNames.map(size => <td key={size}>{style.bySize.get(size) ?? ''}</td>)}
                <td><b>{style.pieces}</b></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              {sizeNames.map(size => <td key={size}>{sizeTotal(size)}</td>)}
              <td>{allPieces}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {named.length > 0 && (
        <ul className="named" aria-label="Notes on sizes">
          {named.map((one, at) => (
            <li key={at}><span>{one.style}, {one.size}:</span> {one.note}</li>
          ))}
        </ul>
      )}
    </>
  )
}

/** "Collar Zip Long sleeve", with the group's note after it when it has one. */
function styleName(group: GridGroup): string {
  const parts = [group.neck?.name, group.sleeve?.name].filter(Boolean).join(' ')
  const name = parts === '' ? 'Garment' : parts
  return group.note !== null && group.note.trim() !== '' ? `${name} · ${group.note.trim()}` : name
}
