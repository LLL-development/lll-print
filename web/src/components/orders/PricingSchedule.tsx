import { useState } from 'react'

import { ringgit, senFromTyped, typedFromSen } from '../../lib/money'
import { piecesOf } from './orderForm'
import type { Form } from './orderForm'

/**
 * Section 3 of New Quotation: prices and the due date.
 *
 * <p>Hidden on purpose: Discount (SRS FR-1.9 forbids it), Tax and Deposit
 * (the deposit is set at Confirm order), the add-on chips and per-row add-on
 * quantity (the server charges an add-on on every piece), and Additional
 * Items (later work in BUILD_PLAN).
 */
export default function PricingSchedule({
  form,
  materialPriceSen,
  locked,
  change,
}: {
  form: Form
  /** The chosen material's price, shown as the hint when no price is typed. */
  materialPriceSen: number | null
  locked: boolean
  change: (how: (form: Form) => Form) => void
}) {
  const [name, setName] = useState('')
  const [priceTyped, setPriceTyped] = useState('')

  function addAddOn() {
    if (name.trim() === '') {
      return
    }
    change(f => ({
      ...f,
      addOns: [...f.addOns, { name: name.trim(), amountTyped: typedFromSen(senFromTyped(priceTyped)), chargedPer: 'piece' }],
    }))
    setName('')
    setPriceTyped('')
  }

  return (
    <section className="sec" aria-labelledby="nq-s3">
      <div className="sh">
        <div>
          <h2 id="nq-s3">Pricing &amp; Schedule</h2>
          <span className="hint">Prices for this quotation</span>
        </div>
      </div>

      <div className="grid2">
        <div className="fld">
          <span className="lab">Total Quantity</span>
          <span className="inp ro">{piecesOf(form)}</span>
          <span className="hint">Auto-calculated from item breakdown</span>
        </div>
        <div className="fld">
          <label className="lab" htmlFor="nq-due">Due Date</label>
          <input
            id="nq-due"
            className="inp"
            type="date"
            value={form.dateWanted}
            disabled={locked}
            onChange={event => change(f => ({ ...f, dateWanted: event.target.value }))}
          />
        </div>
        <div className="fld">
          <label className="lab" htmlFor="nq-unit">Base Unit Price (RM)</label>
          <input
            id="nq-unit"
            className="inp"
            inputMode="decimal"
            placeholder={materialPriceSen === null ? '0.00' : typedFromSen(materialPriceSen)}
            value={form.basePriceTyped}
            disabled={locked}
            onChange={event => change(f => ({ ...f, basePriceTyped: event.target.value }))}
          />
        </div>
        <div className="fld">
          <label className="lab" htmlFor="nq-setup">Design / Setup Fee (RM)</label>
          <input
            id="nq-setup"
            className="inp"
            inputMode="decimal"
            placeholder="0.00"
            value={form.setupFeeTyped}
            disabled={locked}
            onChange={event => change(f => ({ ...f, setupFeeTyped: event.target.value }))}
          />
        </div>
      </div>

      {(!locked || form.addOns.length > 0) && (
        <div className="box">
          <div className="lab">
            <span>Custom Add-ons</span>
            <span className="lab-note">Price per piece</span>
          </div>

          {form.addOns.map((addOn, at) => (
            <div className="aline" key={`${addOn.name}-${at}`}>
              <b>{addOn.name}</b>
              <span>
                <em className="mono">
                  {ringgit(senFromTyped(addOn.amountTyped))}
                  {addOn.chargedPer === 'piece' ? ' / piece' : ' once'}
                </em>
                {!locked && (
                  <button
                    type="button"
                    className="rm"
                    onClick={() => change(f => ({ ...f, addOns: f.addOns.filter((_, k) => k !== at) }))}
                  >
                    Remove
                  </button>
                )}
              </span>
            </div>
          ))}

          {!locked && (
            <div className="arow">
              <input
                className="inp"
                aria-label="Add-on name"
                placeholder="Add-on Name (e.g. Long Sleeve)"
                value={name}
                onChange={event => setName(event.target.value)}
              />
              <input
                className="inp"
                aria-label="Price per piece in ringgit"
                placeholder="Price (RM)"
                inputMode="decimal"
                value={priceTyped}
                onChange={event => setPriceTyped(event.target.value)}
              />
              <button type="button" className="obtn" onClick={addAddOn}>Add</button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
