import { useState } from 'react'

import type { Order } from '../../lib/types'
import Workings from './Workings'
import type { Form } from './orderForm'

/**
 * The parts of the old order desk the board has no place for, kept below
 * Pricing: the server's price breakdown (FR-1.7), the delivery charge, Send,
 * and the customer's link once sent.
 */
export default function SendQuotation({
  saved,
  form,
  locked,
  sending,
  change,
  onSend,
}: {
  saved: Order
  form: Form
  locked: boolean
  sending: boolean
  change: (how: (form: Form) => Form) => void
  onSend: (validUntil: string) => void
}) {
  const [validUntil, setValidUntil] = useState('')
  const [copied, setCopied] = useState(false)

  const customerLink
    = saved.publicToken === null
      ? null
      : `${window.location.origin}${window.location.pathname}#/q/${saved.publicToken}`

  return (
    <>
      <section className="sec" aria-labelledby="nq-s4">
        <div className="sh">
          <div>
            <h2 id="nq-s4">Price Breakdown</h2>
            <span className="hint">Worked out by the server when you save</span>
          </div>
        </div>
        <div className="grid2">
          <div className="fld">
            <label className="lab" htmlFor="nq-delivery">Delivery Charge (RM)</label>
            <input
              id="nq-delivery"
              className="inp"
              inputMode="decimal"
              placeholder="0.00"
              value={form.shippingChargeTyped}
              disabled={locked}
              onChange={event => change(f => ({ ...f, shippingChargeTyped: event.target.value }))}
            />
          </div>
        </div>
        <Workings
          lines={saved.workings}
          pieces={saved.pieces}
          itemSubtotalSen={saved.itemSubtotalSen}
          shippingChargeSen={saved.shippingChargeSen}
          grandTotalSen={saved.grandTotalSen}
        />
      </section>

      {!locked && (
        <section className="sec" aria-labelledby="nq-s5">
          <div className="sh">
            <div>
              <h2 id="nq-s5">Send to Customer</h2>
              <span className="hint">Once sent, the quotation is locked and you get a link for the customer</span>
            </div>
          </div>
          <div className="sendrow">
            <div className="fld">
              <label className="lab" htmlFor="nq-valid">Prices Good Until</label>
              <input
                id="nq-valid"
                className="inp"
                type="date"
                value={validUntil}
                onChange={event => setValidUntil(event.target.value)}
              />
            </div>
            <button
              type="button"
              className="obtn"
              disabled={validUntil === '' || sending}
              onClick={() => onSend(validUntil)}
            >
              {sending ? 'Sending…' : 'Send'}
            </button>
          </div>
        </section>
      )}

      {customerLink !== null && (
        <section className="sec" aria-labelledby="nq-s6">
          <div className="sh">
            <div>
              <h2 id="nq-s6">Customer Link</h2>
              <span className="hint">
                Prices good until {saved.validUntil}. Copy this and send it yourself. Nothing is sent for you.
              </span>
            </div>
          </div>
          <div className="sendrow">
            <input className="inp" readOnly value={customerLink} aria-label="The customer's link" />
            <button
              type="button"
              className="obtn"
              onClick={() => {
                void navigator.clipboard?.writeText(customerLink)
                setCopied(true)
              }}
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
            <a className="obtn" href={customerLink} target="_blank" rel="noreferrer">Open</a>
          </div>
        </section>
      )}
    </>
  )
}
