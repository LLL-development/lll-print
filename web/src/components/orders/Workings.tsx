import { ringgit } from '../../lib/money'
import type { Line } from '../../lib/types'

/**
 * The working out behind the total (FR-1.7).
 *
 * <p>A total with nothing behind it is not acceptable in this system, so every
 * figure that affects it appears here: what it is, how many it applies to, the
 * price each, and the result. A free option shows at RM 0.00 rather than being
 * hidden.
 *
 * <p>Size lines that come to RM 0.00 are folded into a block the reader opens,
 * because twenty of them filled the page and pushed the total out of sight.
 * They are folded, never dropped, and **a size line carrying any price at all
 * stays in the main table** — Kids is priced at minus RM 2.00, so this is a
 * real case and not a theoretical one.
 *
 * <p>These lines are the server's answer. Nothing here is calculated.
 */
export default function Workings({
  lines,
  pieces,
  itemSubtotalSen,
  shippingChargeSen,
  grandTotalSen,
}: {
  lines: Line[]
  pieces: number
  itemSubtotalSen: number
  shippingChargeSen: number
  grandTotalSen: number
}) {
  const partInPlainWords: Record<string, string> = {
    price_per_piece: 'The garment',
    specification: 'For the whole order',
    garment_group_option: 'Garment group',
    size_option: 'Size',
    order_charge: 'Charge',
  }

  const folded = lines.filter(line => line.part === 'size_option' && line.amountSen === 0)
  const shown = lines.filter(line => !(line.part === 'size_option' && line.amountSen === 0))

  const row = (line: Line, at: number) => (
    <tr key={`${line.part}-${line.what}-${at}`}>
      <td>
        {line.what}
        <span className="line-part">{partInPlainWords[line.part] ?? line.part}</span>
      </td>
      <td className="count">{line.howMany}</td>
      <td className="money">{ringgit(line.eachSen)}</td>
      <td className="money">{ringgit(line.amountSen)}</td>
    </tr>
  )

  return (
    <div className="workings">
      <div className="workings-head">
        <h2>The total</h2>
        <p className="quiet">{pieces} {pieces === 1 ? 'piece' : 'pieces'}</p>
      </div>

      {shown.length === 0 && folded.length === 0 && (
        <p className="quiet">Nothing priced yet.</p>
      )}

      {shown.length > 0 && (
            <table className="list">
              <thead>
                <tr>
                  <th>What</th>
                  <th className="count">How many</th>
                  <th className="money">Each</th>
                  <th className="money">Amount</th>
                </tr>
              </thead>
              <tbody>{shown.map(row)}</tbody>
            </table>
      )}

      {folded.length > 0 && (
        <details className="folded-lines">
          <summary>
            The sizes, {folded.length} {folded.length === 1 ? 'line' : 'lines'}, every one at RM 0.00
          </summary>
          <table className="list">
            <thead>
              <tr>
                <th>What</th>
                <th className="count">How many</th>
                <th className="money">Each</th>
                <th className="money">Amount</th>
              </tr>
            </thead>
            <tbody>{folded.map(row)}</tbody>
          </table>
        </details>
      )}

      <dl className="totals">
        <div>
          <dt>Items</dt>
          <dd>{ringgit(itemSubtotalSen)}</dd>
        </div>
        <div>
          <dt>Delivery</dt>
          <dd>{ringgit(shippingChargeSen)}</dd>
        </div>
        <div className="grand">
          <dt>Total</dt>
          <dd>{ringgit(grandTotalSen)}</dd>
        </div>
      </dl>
    </div>
  )
}
