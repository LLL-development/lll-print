import { useQuery } from '@tanstack/react-query'
import { MessageCircle } from 'lucide-react'

import { data } from '../lib/api/source'
import { formatCalendarDate } from '../lib/dates'
import { whatsAppLink } from '../lib/jobs'
import { ringgit } from '../lib/money'
import type { Tracking } from '../lib/types'

import '../styles/track-order.css'

/**
 * The customer's tracking page, opened by the link the shop sends
 * (`#/t/<token>`), laid out like canvas-F TrackOrder.html.
 *
 * <p>No sign in. The customer sees "Delayed" when the order is late; "Due
 * soon" is for the shop only. Every figure is the server's.
 */

/** The size table: a row per variant, the sizes across. Only pieces are counted here. */
function sizeTable(rows: Tracking['rows']) {
  const sizes: string[] = []
  const variants: { name: string; bySize: Map<string, number>; total: number }[] = []
  for (const row of rows) {
    if (!sizes.includes(row.size)) {
      sizes.push(row.size)
    }
    let variant = variants.find(one => one.name === row.variant)
    if (variant === undefined) {
      variant = { name: row.variant, bySize: new Map(), total: 0 }
      variants.push(variant)
    }
    variant.bySize.set(row.size, (variant.bySize.get(row.size) ?? 0) + row.quantity)
    variant.total += row.quantity
  }
  return { sizes, variants }
}

function whenOf(step: Tracking['steps'][number], first: boolean): string {
  if (step.state === 'now') {
    return 'In progress'
  }
  if (step.state === 'done' && step.on !== null) {
    return first ? formatCalendarDate(step.on) : `Finished ${formatCalendarDate(step.on)}`
  }
  return ''
}

export default function TrackOrderScreen({ token }: { token: string }) {
  const tracking = useQuery({ queryKey: ['tracking', token], queryFn: () => data.tracking(token) })

  if (tracking.isPending) {
    return <div className="tr"><main className="wrap"><p className="tr-wait">Opening your order...</p></main></div>
  }
  if (tracking.isError) {
    return (
      <div className="tr">
        <main className="wrap">
          <p className="tr-wait" role="alert">{(tracking.error as Error).message}</p>
        </main>
      </div>
    )
  }

  const seen = tracking.data
  const done = seen.steps.filter(step => step.state === 'done').length
  const table = sizeTable(seen.rows)

  return (
    <div className="tr">
      <div className="reg" aria-hidden="true">
        <i style={{ background: '#00A3E0' }} /><i style={{ background: '#C4005F' }} />
        <i style={{ background: '#F2C100' }} /><i style={{ background: '#18181B' }} />
      </div>
      <header className="bar">
        <div className="bar-in">
          <span className="logo" aria-hidden="true">{seen.shopName.charAt(0).toUpperCase()}</span>
          <b>{seen.shopName}</b>
        </div>
      </header>

      <main className="wrap">
        <section className="card" aria-labelledby="tr-title">
          <div className="ref">{[seen.number, seen.invoiceNumber].filter(Boolean).join(' · ')}</div>
          <div className="pills">
            <span className="pill">{seen.stageNow}</span>
            {seen.delayed && <span className="pill late">Delayed</span>}
          </div>
          <h1 id="tr-title">{seen.jobTitle}</h1>
          <div className="facts">
            {seen.services.length > 0 && <span>{seen.services.join(', ')}</span>}
            <span><b>{seen.pieces} pcs</b></span>
            <span>Wanted by <b>{formatCalendarDate(seen.dueDate)}</b></span>
          </div>
          {seen.deliveryAddress != null && (
            <p className="addr">Sent to <b>{seen.deliveryAddress}</b></p>
          )}
          {seen.trackingNumber != null && (
            <p className="addr">Tracking no. <b>{seen.trackingNumber}</b></p>
          )}
        </section>

        {seen.cancelled === true ? (
          // A cancelled order has no steps left to follow; the payment box below stays.
          <section className="card" aria-labelledby="tr-steps">
            <div className="chead">
              <span className="k" id="tr-steps">Where your order is</span>
            </div>
            <p className="gone">This order was cancelled. Contact us on WhatsApp if you have questions.</p>
          </section>
        ) : (
        <section className="card" aria-labelledby="tr-steps">
          <div className="chead">
            <span className="k" id="tr-steps">Where your order is</span>
            <span>{done} of {seen.steps.length} done</span>
          </div>
          <ol className="steps">
            {seen.steps.map((step, at) => (
              <li key={`${step.name}-${at}`} className={step.state}>
                <span className="dot" aria-hidden="true">{step.state === 'done' ? '✓' : at + 1}</span>
                <span className="sname">
                  {step.name}
                  <span className="swhen">{whenOf(step, at === 0)}</span>
                </span>
              </li>
            ))}
          </ol>
          {seen.delayed && (
            <div className="next">
              <b>Delayed</b>
              Sorry, your order is taking longer than planned. We will message you on WhatsApp as soon as it is ready.
            </div>
          )}
        </section>
        )}

        {seen.payment !== null && (
          <section className="card" aria-labelledby="tr-pay">
            <div className="chead"><span className="k" id="tr-pay">Payment</span></div>
            <div className="pay">
              <div><span>Order total</span><span>{ringgit(seen.payment.grandTotalSen)}</span></div>
              <div>
                <span>Paid {seen.payment.depositPaid && <span className="paid">Deposit</span>}</span>
                <span>{ringgit(seen.payment.paidSen)}</span>
              </div>
              <div className="bal"><span>Balance</span><span>{ringgit(seen.payment.balanceSen)}</span></div>
            </div>
            {seen.payment.balanceSen > 0 && seen.cancelled !== true && (
              <p className="hint">Please pay the balance before your order is sent out or collected.</p>
            )}
          </section>
        )}

        {table.variants.length > 0 && (
          <section className="card" aria-labelledby="tr-items">
            <div className="chead"><span className="k" id="tr-items">Your order</span><span>{seen.pieces} pcs</span></div>
            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th scope="col" style={{ textAlign: 'left' }}>Style</th>
                    {table.sizes.map(size => <th key={size} scope="col">{size}</th>)}
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {table.variants.map(variant => (
                    <tr key={variant.name}>
                      <th scope="row">{variant.name}</th>
                      {table.sizes.map(size => <td key={size}>{variant.bySize.get(size) ?? ''}</td>)}
                      <td><b>{variant.total}</b></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {seen.shopPhone !== null && (
          <section className="card help">
            <p>Questions about your order?</p>
            <a className="primary" href={whatsAppLink(seen.shopPhone)} target="_blank" rel="noreferrer">
              <MessageCircle size={16} strokeWidth={2} aria-hidden="true" />
              WhatsApp {seen.shopName}
            </a>
          </section>
        )}

        <p className="foot">{seen.shopName} &middot; Order tracking</p>
      </main>
    </div>
  )
}
