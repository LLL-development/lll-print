import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'

import type { CatalogueOption } from '../../lib/types'
import OptionSelect from './OptionSelect'
import { collarOf, withMultiCollar } from './orderForm'
import type { Form, ItemRow } from './orderForm'

/**
 * Section 2 of New Quotation: the garments, one row per size.
 *
 * <p>The board's Cutting Pattern is the server's Sleeve here, because sleeve
 * is what the server prices. The board's automatic add-on tags on each row
 * stay hidden until the server can price them (BUILD_PLAN, later work).
 */
export default function ItemBreakdown({
  form,
  byKind,
  locked,
  change,
}: {
  form: Form
  byKind: Record<string, CatalogueOption[]>
  locked: boolean
  change: (how: (form: Form) => Form) => void
}) {
  const collars = byKind.neck ?? []
  const sleeves = byKind.sleeve ?? []
  const sizes = byKind.size ?? []
  const nameOf = (id: number | null) => collars.find(one => one.id === id)?.name ?? ''

  const [sleeveOptionId, setSleeveOptionId] = useState<number | null>(null)
  const [sizeOptionId, setSizeOptionId] = useState<number | null>(null)
  const [collarOptionId, setCollarOptionId] = useState<number | null>(null)
  const [quantityTyped, setQuantityTyped] = useState('')
  const [note, setNote] = useState('')

  const picked = collars.filter(one => form.pickedCollars.includes(one.id))
  const multi = form.multiCollar
  const rowClass = multi ? 'irow mc' : 'irow'

  function addItem() {
    const quantity = Number.parseInt(quantityTyped, 10)
    if (sizeOptionId === null || !(quantity > 0)) {
      return
    }
    const collar = multi
      ? (form.pickedCollars.includes(collarOptionId ?? -1) ? collarOptionId : form.pickedCollars[0] ?? null)
      : form.collarOptionId
    const row: ItemRow = {
      sleeveOptionId,
      sleeveName: sleeves.find(one => one.id === sleeveOptionId)?.name ?? '',
      sizeOptionId,
      sizeName: sizes.find(one => one.id === sizeOptionId)?.name ?? '',
      neckOptionId: collar,
      quantity,
      note: note.trim(),
      groupNote: '',
    }
    change(f => ({ ...f, rows: [...f.rows, row] }))
    setSizeOptionId(null)
    setQuantityTyped('')
    setNote('')
  }

  return (
    <section className="sec" aria-labelledby="nq-s2">
      <div className="sh">
        <div>
          <h2 id="nq-s2">Item Breakdown</h2>
          <span className="hint">Specify sizes and quantity distribution</span>
        </div>
      </div>

      <div className="box">
        <div className="lab">
          <span>Sleeve &amp; Collar Style</span>
          {!locked && (
            <button
              type="button"
              className="tog"
              aria-pressed={multi}
              onClick={() => change(f => withMultiCollar(f, !f.multiCollar))}
            >
              <i><Check size={10} strokeWidth={3.5} aria-hidden="true" /></i>
              Multi-Collar Order
            </button>
          )}
        </div>

        {!locked && (
          <div className="fld">
            <label className="lab start" htmlFor="nq-sleeve">
              Sleeve <small className="opt">(for the items you add next)</small>
            </label>
            <OptionSelect
              id="nq-sleeve"
              options={sleeves}
              chosen={sleeveOptionId}
              nothingChosen="Choose a sleeve (Optional)"
              onChange={setSleeveOptionId}
            />
          </div>
        )}

        {!multi && (
          <div className="fld">
            <label className="lab start" htmlFor="nq-collar">
              Collar Style <small className="opt">(applies to all items)</small>
            </label>
            <OptionSelect
              id="nq-collar"
              options={collars}
              chosen={form.collarOptionId}
              nothingChosen="Choose a collar"
              disabled={locked}
              onChange={id => change(f => ({ ...f, collarOptionId: id }))}
            />
          </div>
        )}

        {multi && (
          <div className="fld">
            <span className="lab start">
              Collars in this order{' '}
              <small className="opt">({picked.length} selected, choose per item below)</small>
            </span>
            <div className="cpick">
              {collars.map(collar => {
                const on = form.pickedCollars.includes(collar.id)
                return (
                  <button
                    key={collar.id}
                    type="button"
                    className="cchip"
                    aria-pressed={on}
                    disabled={locked}
                    onClick={() => change(f => ({
                      ...f,
                      pickedCollars: on
                        ? f.pickedCollars.filter(id => id !== collar.id)
                        : [...f.pickedCollars, collar.id],
                    }))}
                  >
                    {collar.name}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {form.rows.length > 0 && (
        <div className="sizes" role="table" aria-label="Items">
          <div className={`${rowClass} hd`} role="row">
            <span role="columnheader" className="c-sleeve">Sleeve</span>
            <span role="columnheader" className="c-size">Size</span>
            {multi && <span role="columnheader" className="c-collar">Collar</span>}
            <span role="columnheader" className="c-qty">Qty</span>
            <span role="columnheader" className="c-note">Notes</span>
            <span role="columnheader" className="c-rm"><span className="sr">Remove</span></span>
          </div>
          {form.rows.map((row, at) => {
            const collar = collarOf(form, row)
            // A row keeps its collar in the list even after its chip is
            // turned off, so the box never shows a collar it is not in.
            const offered = collar === null || form.pickedCollars.includes(collar)
              ? picked
              : [...picked, ...collars.filter(one => one.id === collar)]
            return (
              <div className={rowClass} role="row" key={at}>
                <span role="cell" className="c-sleeve">{row.sleeveName === '' ? 'Not chosen' : row.sleeveName}</span>
                <span role="cell" className="c-size mono">{row.sizeName}</span>
                {multi && (
                  <span role="cell" className="c-collar">
                    {locked
                      ? nameOf(collar)
                      : (
                          <span className="ssel">
                            <OptionSelect
                              label={`Collar for ${row.sizeName}, row ${at + 1}`}
                              options={offered}
                              chosen={collar}
                              nothingChosen="Choose"
                              onChange={id => change(f => ({
                                ...f,
                                rows: f.rows.map((one, k) => k === at ? { ...one, neckOptionId: id } : one),
                              }))}
                            />
                          </span>
                        )}
                  </span>
                )}
                <span role="cell" className="c-qty mono">{row.quantity}</span>
                <span role="cell" className="c-note hint">{row.note}</span>
                <span role="cell" className="c-rm">
                  {!locked && (
                    <button
                      type="button"
                      className="rmx"
                      aria-label={`Remove ${row.sizeName}, row ${at + 1}`}
                      onClick={() => change(f => ({ ...f, rows: f.rows.filter((_, k) => k !== at) }))}
                    >
                      <X size={16} strokeWidth={2} aria-hidden="true" />
                    </button>
                  )}
                </span>
              </div>
            )
          })}
        </div>
      )}

      {form.rows.length === 0 && (
        <div className="nosize">
          <b>No items added yet</b>
          {!locked && 'Add items using the quick form below'}
        </div>
      )}

      {!locked && (
        <div className="box">
          <div className="lab"><span>Quick Add Item</span></div>
          <div className={multi ? 'qadd mc' : 'qadd'}>
            <OptionSelect
              label="Size"
              options={sizes}
              chosen={sizeOptionId}
              nothingChosen="Size"
              onChange={setSizeOptionId}
            />
            {multi && (
              <span className="q-collar">
                <OptionSelect
                  label="Collar"
                  options={picked}
                  chosen={form.pickedCollars.includes(collarOptionId ?? -1) ? collarOptionId : picked[0]?.id ?? null}
                  onChange={setCollarOptionId}
                />
              </span>
            )}
            <input
              className="inp"
              aria-label="Quantity"
              placeholder="Qty"
              inputMode="numeric"
              value={quantityTyped}
              onChange={event => setQuantityTyped(event.target.value)}
            />
            <input
              className="inp q-note"
              aria-label="Notes"
              placeholder="Notes (Optional)"
              value={note}
              onChange={event => setNote(event.target.value)}
            />
            <button type="button" className="plus" aria-label="Add item" onClick={addItem}>
              <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
