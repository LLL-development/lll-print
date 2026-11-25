import { useEffect, useId, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSubmit } from '../../lib/useSubmit'
import { ChevronDown, X } from 'lucide-react'

import { data } from '../../lib/api/source'
import { notify } from '../../lib/notice'
import { needsDeliveryAddress } from './orderForm'
import { balanceAfter, DAYS_TO_DUE, depositFor, DEPOSIT_PERCENT, shopDayPlus } from '../../lib/deposit'
import { useDepositPercent } from '../../lib/useDepositPercent'
import { ringgit, senFromTyped, typedFromSen } from '../../lib/money'
import type { Confirmed, Order, PaymentMethod } from '../../lib/types'
import '../../styles/confirm-order.css'

/**
 * Confirm order, laid out like canvas-F ConfirmOrder.html.
 *
 * <p>The customer agreed on WhatsApp. The shop types the deposit, how it was
 * paid and the due date, and the server makes the job and the invoice. The
 * total shown is the quotation's own; the popup sends no total.
 */

const methods: { value: PaymentMethod; label: string }[] = [
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'duitnow', label: 'DuitNow' },
  { value: 'cash', label: 'Cash' },
]

/** "Sublimation · 55 pcs", from the quotation's printing method and pieces. */
function serviceAndQuantity(order: Order): string {
  const services = order.specifications
    .filter(specification => specification.kind === 'printing_method')
    .map(specification => specification.name)
  const pieces = `${order.pieces} pcs`
  return services.length === 0 ? pieces : `${services.join(', ')} · ${pieces}`
}

export function ConfirmOrder({
  order,
  today = new Date(),
  onClose,
  onConfirmed,
}: {
  order: Order
  today?: Date
  onClose: () => void
  onConfirmed: (made: Confirmed) => void
}) {
  const titleId = useId()
  const dialog = useRef<HTMLDivElement>(null)
  const held = useQueryClient()

  const total = order.grandTotalSen
  // Settings' deposit %, or 50% while it is still being read.
  const percent = useDepositPercent() ?? DEPOSIT_PERCENT
  const half = depositFor(total, percent)

  // Until something is typed or picked, the box follows Settings' deposit %.
  const [typedHere, setTyped] = useState<string | null>(null)
  const typed = typedHere ?? typedFromSen(half)
  const [method, setMethod] = useState<PaymentMethod>('bank_transfer')
  // The quotation's own due date when it has one; the server refuses a day
  // already past, so then (or with none) a week from today.
  const [dueDate, setDueDate] = useState(() => {
    const todayIso = shopDayPlus(today, 0)
    return order.dateWanted !== null && order.dateWanted >= todayIso
      ? order.dateWanted
      : shopDayPlus(today, DAYS_TO_DUE)
  })
  const [notes, setNotes] = useState('')
  const [refused, setRefused] = useState<string | null>(null)
  // A sent quotation with a courier but no address is asked for it here.
  const askAddress = needsDeliveryAddress(order.handOver) && (order.deliveryAddress ?? '').trim() === ''
  const [address, setAddress] = useState('')
  const [noAddress, setNoAddress] = useState(false)

  const deposit = senFromTyped(typed)
  // The server's own checks, shown instead of a balance that would be wrong.
  const wrongDeposit = deposit < 0
    ? 'Type RM 0 or more.'
    : deposit > total
      ? `That is more than the quotation total (${ringgit(total)}).`
      : null

  useEffect(() => {
    dialog.current?.focus()
  }, [])

  const confirming = useSubmit({
    mutationFn: () =>
      data.confirmOrder(order.id, {
        depositSen: deposit,
        method,
        dueDate,
        notes: notes.trim() === '' ? null : notes.trim(),
        ...(askAddress ? { deliveryAddress: address.trim() } : {}),
      }),
    onSuccess: async (made: Confirmed) => {
      await Promise.all([
        held.invalidateQueries({ queryKey: ['orders'] }),
        held.invalidateQueries({ queryKey: ['invoices'] }),
      ])
      notify(`Order confirmed. Job and ${made.invoiceNumber} created`)
      onConfirmed(made)
    },
    onError: (notConfirmed: Error) => setRefused(notConfirmed.message),
  })

  const presets: { label: string; sen: number }[] = [
    { label: `${percent}% (${ringgit(half)})`, sen: half },
    { label: 'Full payment', sen: total },
    { label: 'RM 0 (pay later)', sen: 0 },
  ]

  return (
    <div className="nq co">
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
            <h1 id={titleId}>Confirm order</h1>
            <p>Record the deposit and send this order to Print Jobs</p>
          </div>
          <button type="button" className="cx" title="Close" aria-label="Close" onClick={onClose}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="cb2">
          <dl className="sum">
            <dt>Customer</dt>
            <dd>{order.customerName ?? 'Not chosen yet'}</dd>
            <dt>Job</dt>
            <dd>{order.jobTitle}</dd>
            <dt>Service &amp; quantity</dt>
            <dd>{serviceAndQuantity(order)}</dd>
            <dt className="tl">Quotation total</dt>
            <dd className="tv">{ringgit(total)}</dd>
          </dl>

          <div className="f">
            <label className="fl" htmlFor={`${titleId}-dep`}>
              Deposit received {wrongDeposit === null && <span>Balance {ringgit(balanceAfter(total, deposit))}</span>}
            </label>
            <div className="money">
              <b>RM</b>
              <input
                id={`${titleId}-dep`}
                inputMode="decimal"
                value={typed}
                onChange={event => setTyped(event.target.value)}
              />
            </div>
            {wrongDeposit !== null && <p className="refused" role="alert">{wrongDeposit}</p>}
            <div className="pre" role="group" aria-label="Quick deposit">
              {presets.map(preset => (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={deposit === preset.sen}
                  onClick={() => setTyped(typedFromSen(preset.sen))}
                >
                  {preset.label}
                </button>
              ))}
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
                  {methods.map(choice => (
                    <option key={choice.value} value={choice.value}>{choice.label}</option>
                  ))}
                </select>
                <ChevronDown size={14} strokeWidth={2.2} color="#18181B" aria-hidden="true" />
              </span>
            </div>
            <div className="f">
              <label className="fl" htmlFor={`${titleId}-due`}>Due date</label>
              <input
                id={`${titleId}-due`}
                className="fi"
                type="date"
                value={dueDate}
                onChange={event => setDueDate(event.target.value)}
              />
            </div>
          </div>

          {askAddress && (
            <div className="f">
              <label className="fl" htmlFor={`${titleId}-addr`}>Delivery address</label>
              <textarea
                id={`${titleId}-addr`}
                className="fi"
                placeholder="e.g. 12 Jalan Mawar, 43000 Kajang, Selangor"
                value={address}
                aria-invalid={noAddress}
                onChange={event => {
                  setAddress(event.target.value)
                  setNoAddress(false)
                }}
              />
              {noAddress && <p className="refused" role="alert">Type the delivery address.</p>}
            </div>
          )}

          <div className="f">
            <label className="fl" htmlFor={`${titleId}-note`}>
              Notes <span className="opt">(optional)</span>
            </label>
            <textarea
              id={`${titleId}-note`}
              className="fi"
              placeholder="e.g. Artwork confirmed on WhatsApp"
              value={notes}
              onChange={event => setNotes(event.target.value)}
            />
          </div>

          {refused !== null && <p className="refused" role="alert">{refused}</p>}
        </div>

        <div className="cf">
          <span className="ref">{order.number}</span>
          <div className="acts">
            <button type="button" className="ghost" onClick={onClose}>Cancel</button>
            <button
              type="button"
              className="go"
              disabled={confirming.isPending || wrongDeposit !== null}
              onClick={() => {
                setRefused(null)
                if (askAddress && address.trim() === '') {
                  setNoAddress(true)
                  return
                }
                confirming.mutate()
              }}
            >
              Confirm order
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
