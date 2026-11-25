import { useEffect, useId, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSubmit } from '../../lib/useSubmit'
import { ChevronDown, X } from 'lucide-react'

import { data } from '../../lib/api/source'
import { notify } from '../../lib/notice'
import { formatCalendarDate } from '../../lib/dates'
import { balanceAfter, shopDayPlus } from '../../lib/deposit'
import { ringgit, senFromTyped, typedFromSen } from '../../lib/money'
import type { Invoice, PaymentMethod } from '../../lib/types'
import '../../styles/confirm-order.css'
import '../../styles/record-payment.css'

/**
 * Record payment, laid out like canvas-F RecordPayment.html.
 *
 * <p>Any amount, kept as a list on the invoice. "After this" is only a guide
 * while typing; the server checks the amount against the balance and works
 * the new balance out itself.
 */

const METHOD_WORDS: Record<PaymentMethod, string> = {
  bank_transfer: 'Bank transfer',
  duitnow: 'DuitNow',
  cash: 'Cash',
}

const methods = Object.entries(METHOD_WORDS) as [PaymentMethod, string][]

export function RecordPayment({
  invoice,
  today = new Date(),
  onClose,
}: {
  invoice: Invoice
  today?: Date
  onClose: () => void
}) {
  const titleId = useId()
  const dialog = useRef<HTMLDivElement>(null)
  const held = useQueryClient()

  const [typed, setTyped] = useState(typedFromSen(invoice.balanceSen))
  const [method, setMethod] = useState<PaymentMethod>('bank_transfer')
  const [paidOn, setPaidOn] = useState(shopDayPlus(today, 0))
  const [refused, setRefused] = useState<string | null>(null)

  const amount = senFromTyped(typed)
  const left = balanceAfter(invoice.balanceSen, amount)
  // The same two checks the server makes, shown instead of "After this".
  const wrongAmount = amount <= 0
    ? 'Type more than RM 0.'
    : amount > invoice.balanceSen
      ? `That is more than the balance due (${ringgit(invoice.balanceSen)}).`
      : null

  useEffect(() => {
    dialog.current?.focus()
  }, [])

  const save = useSubmit({
    mutationFn: () => data.recordPayment(invoice.id, { amountSen: amount, method, paidOn }),
    onSuccess: async () => {
      // The job's hand over waits for the balance, so its money due is read again too.
      await Promise.all([
        held.invalidateQueries({ queryKey: ['invoices'] }),
        held.invalidateQueries({ queryKey: ['jobs'] }),
      ])
      notify('Payment saved')
      onClose()
    },
    onError: (notSaved: Error) => setRefused(notSaved.message),
  })

  return (
    <div className="nq co rp">
      <div
        ref={dialog}
        className="dlg sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            onClose()
          }
        }}
      >
        <div className="ch">
          <div>
            <h1 id={titleId}>Record payment</h1>
            <p>{[invoice.number, invoice.customerName ?? 'No customer', invoice.jobTitle].join(' · ')}</p>
          </div>
          <button type="button" className="cx" title="Close" aria-label="Close" onClick={onClose}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="cb2">
          <dl className="sum">
            <dt>Invoice total</dt>
            <dd>{ringgit(invoice.grandTotalSen)}</dd>
            <dt>Paid so far</dt>
            <dd>{ringgit(invoice.paidSen)}</dd>
            <dt className="tl">Balance due</dt>
            <dd className="tv">{ringgit(invoice.balanceSen)}</dd>
          </dl>

          {invoice.payments.length > 0 && (
            <div className="hist">
              <div className="hh">Payments</div>
              {invoice.payments.map(payment => (
                <div key={payment.id} className="hr">
                  <span className="what">{payment.deposit ? 'Deposit' : 'Payment'}</span>
                  <b>{ringgit(payment.amountSen)}</b>
                  <span>{formatCalendarDate(payment.paidOn)} &middot; {METHOD_WORDS[payment.method]}</span>
                </div>
              ))}
            </div>
          )}

          <div className="f">
            <label className="fl" htmlFor={`${titleId}-amt`}>Amount received</label>
            <div className="money">
              <b>RM</b>
              <input
                id={`${titleId}-amt`}
                inputMode="decimal"
                value={typed}
                onChange={event => setTyped(event.target.value)}
              />
            </div>
            <div className="pre" role="group" aria-label="Quick amount">
              <button
                type="button"
                aria-pressed={amount === invoice.balanceSen}
                onClick={() => setTyped(typedFromSen(invoice.balanceSen))}
              >
                Full balance ({ringgit(invoice.balanceSen)})
              </button>
            </div>
          </div>

          <div className="two">
            <div className="f">
              <label className="fl" htmlFor={`${titleId}-pay`}>Payment method</label>
              <span className="sl">
                <select
                  id={`${titleId}-pay`}
                  className="fi"
                  value={method}
                  onChange={event => setMethod(event.target.value as PaymentMethod)}
                >
                  {methods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <ChevronDown size={14} strokeWidth={2.2} color="#18181B" aria-hidden="true" />
              </span>
            </div>
            <div className="f">
              <label className="fl" htmlFor={`${titleId}-date`}>Date received</label>
              <input
                id={`${titleId}-date`}
                className="fi"
                type="date"
                value={paidOn}
                onChange={event => setPaidOn(event.target.value)}
              />
            </div>
          </div>

          {wrongAmount === null
            ? (
                <div className="after">
                  After this: balance <b>{ringgit(left)}</b> &middot; invoice will show{' '}
                  <b>{left === 0 ? 'Paid' : `Due ${ringgit(left)}`}</b>
                </div>
              )
            : <p className="refused" role="alert">{wrongAmount}</p>}

          {refused !== null && <p className="refused" role="alert">{refused}</p>}
        </div>

        <div className="cf">
          <span className="ref">{invoice.number}</span>
          <div className="acts">
            <button type="button" className="ghost" onClick={onClose}>Cancel</button>
            <button
              type="button"
              className="go"
              disabled={save.isPending || wrongAmount !== null}
              onClick={() => {
                setRefused(null)
                save.mutate()
              }}
            >
              Save payment
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
