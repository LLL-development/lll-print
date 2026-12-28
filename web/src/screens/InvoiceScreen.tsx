import { useQuery } from '@tanstack/react-query'
import { Download, MessageCircle } from 'lucide-react'

import SizeGrid from '../components/orders/SizeGrid'
import { data } from '../lib/api/source'
import { formatCalendarDate } from '../lib/dates'
import { CANCELLED_ORDER_NOTE, whatsAppLink } from '../lib/jobs'
import { ringgit } from '../lib/money'
import { formatPhone } from '../lib/phone'
import type { Line, PaymentState } from '../lib/types'

import { invoiceTermsOf } from '../lib/terms'
import '../styles/customer-quote.css'
import '../styles/invoice-view.css'

/**
 * The customer's invoice, opened by the link the shop sends (`#/i/<token>`),
 * laid out like canvas-F InvoiceView.html.
 *
 * <p>No sign in, and nothing else reachable from here. Every figure is the
 * server's: the lines are the quotation the customer agreed to, and paid and
 * balance come from the invoice's payments. **No money is worked out here.**
 *
 * <p>The bank details under How to pay and the terms come from Settings; the
 * bank box shows only once a bank is saved. Tax is left off: the shop charges
 * none.
 */

const PART: Record<string, string> = {
  price_per_piece: 'Base price per piece',
  specification: 'For the whole order',
  garment_group_option: 'Style option',
  size_option: 'Size',
  order_charge: 'Charge',
}

const STAMP: Record<PaymentState, string> = {
  unpaid: 'Unpaid',
  part_paid: 'Part paid',
  paid: 'Paid',
}

const shortDay = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', timeZone: 'UTC' })

export default function InvoiceScreen({ token }: { token: string }) {
  const invoice = useQuery({ queryKey: ['customer-invoice', token], queryFn: () => data.customerInvoice(token) })

  if (invoice.isPending) {
    return <div className="cq"><p className="cq-wait">Opening the invoice...</p></div>
  }
  if (invoice.isError) {
    return (
      <div className="cq">
        <main className="wrap">
          <p className="cq-refused" role="alert">{(invoice.error as Error).message}</p>
        </main>
      </div>
    )
  }

  const seen = invoice.data
  const { quotation } = seen
  const { shop } = quotation
  const specification = (kind: string) => quotation.specifications.find(one => one.kind === kind)?.name
  const service = specification('printing_method')
  const material = specification('material')
  const free = (line: Line) => line.amountSen === 0
  const shown = quotation.workings.filter(line => !free(line))

  return (
    <div className="cq iv">
      <div className="reg" aria-hidden="true"><i className="c" /><i className="m" /><i className="y" /><i className="k" /></div>

      <header className="bar">
        <div className="bar-in">
          <div className="shop">
            <span className="logo" aria-hidden="true">{shop.name.charAt(0).toUpperCase()}</span>
            <b>{shop.name}</b>
          </div>
          <div className="acts">
            {shop.phone !== null && (
              <a className="obtn" href={whatsAppLink(shop.phone)} target="_blank" rel="noreferrer">
                <MessageCircle size={16} strokeWidth={2} aria-hidden="true" />
                Reply on WhatsApp
              </a>
            )}
            {/* The browser's own print dialog, where Save as PDF is one of the printers. */}
            <button type="button" className="primary" onClick={() => window.print()}>
              <Download size={16} strokeWidth={2} aria-hidden="true" />
              Download PDF
            </button>
          </div>
        </div>
      </header>

      <main className="wrap">
        <article className="doc" aria-labelledby="iv-title">
          <div className="dtop">
            <div className="from">
              <b>{shop.name}</b>
              {shop.registrationNumber !== null && <span>{shop.registrationNumber}</span>}
              {shop.address !== null && <span>{shop.address}</span>}
              {(shop.phone !== null || shop.email !== null) && (
                <span>{[shop.phone, shop.email].filter(Boolean).join(' · ')}</span>
              )}
            </div>
            <div className="ttl">
              <span className="stamp">{STAMP[seen.paymentState]}</span>
              {/* Amounts and payments stay as they are; a refund is handled outside the system. */}
              {seen.jobCancelled === true && <span className="stamp jobx">Job cancelled</span>}
              <h1 id="iv-title">Invoice</h1>
              <dl className="meta">
                <dt>Invoice no.</dt>
                <dd className="mono">{seen.number}</dd>
                <dt>Order no.</dt>
                <dd className="mono">{seen.orderNumber}</dd>
                <dt>Issue date</dt>
                <dd>{formatCalendarDate(seen.issuedOn)}</dd>
                <dt>Due date</dt>
                <dd>{formatCalendarDate(seen.dueDate)}</dd>
              </dl>
            </div>
          </div>

          <div className="two">
            <div className="blk">
              <div className="k">Bill to</div>
              <p><b>{quotation.customerName ?? 'Customer'}</b></p>
              {seen.customerPhone !== null && <p>{formatPhone(seen.customerPhone)}</p>}
              {seen.deliveryAddress != null && (
                <>
                  <div className="k dk">Delivery address</div>
                  <p className="addr">{seen.deliveryAddress}</p>
                </>
              )}
            </div>
            <div className="blk">
              <div className="k">Order details</div>
              <dl>
                <dt>Job</dt>
                <dd>{quotation.jobTitle}</dd>
                {service !== undefined && (
                  <>
                    <dt>Service</dt>
                    <dd>{service}</dd>
                  </>
                )}
                {material !== undefined && (
                  <>
                    <dt>Material</dt>
                    <dd>{material}</dd>
                  </>
                )}
                <dt>Quantity</dt>
                <dd>{quotation.pieces} pcs</dd>
              </dl>
            </div>
          </div>

          <div className="lines-wrap">
            <table className="lines">
              <thead>
                <tr>
                  <th scope="col">Description</th>
                  <th scope="col" className="n">Qty</th>
                  <th scope="col" className="n">Unit price</th>
                  <th scope="col" className="n">Amount</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((line, at) => (
                  <tr key={`${line.part}-${line.what}-${at}`}>
                    <td><b>{line.what}</b><small>{PART[line.part] ?? line.part}</small></td>
                    <td className="n qty">{line.howMany}</td>
                    <td className="n each">
                      <span className="times" aria-hidden="true">{line.howMany} x </span>
                      {ringgit(line.eachSen)}
                    </td>
                    <td className="n amt">{ringgit(line.amountSen)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section className="sz" aria-labelledby="iv-sizes">
            <div className="k"><span id="iv-sizes">Size &amp; quantity</span><span>Total {quotation.pieces} pcs</span></div>
            <SizeGrid groups={quotation.garmentGroups} />
          </section>

          <div className="bottom">
            <div className="terms">
              {seen.jobCancelled === true || seen.balanceSen === 0 ? (
                // Nothing left to pay, or the job is cancelled: no bank details and no slip
                // to send. A cancelled job says so, whatever its balance, instead of How to
                // pay or thanking for a finished order.
                <>
                  <div className="k">Payment</div>
                  <p>{seen.jobCancelled === true ? CANCELLED_ORDER_NOTE : 'Paid in full. Thank you.'}</p>
                </>
              ) : (
                <>
                  <div className="k">How to pay</div>
                  {shop.bankName != null && (
                    <dl className="bank">
                      <dt>Bank</dt><dd>{shop.bankName}</dd>
                      <dt>Account name</dt><dd>{shop.bankAccountName ?? ''}</dd>
                      <dt>Account no.</dt><dd>{shop.bankAccountNumber ?? ''}</dd>
                      <dt>Reference</dt><dd className="mono">{seen.number}</dd>
                    </dl>
                  )}
                  <p>Send the payment slip to us on WhatsApp after you pay.</p>
                </>
              )}
              <div className="k">Terms &amp; conditions</div>
              <ul>
                {invoiceTermsOf(shop.terms).map(term => <li key={term}>{term}</li>)}
                {shop.colourDisclaimer !== null && <li>{shop.colourDisclaimer}</li>}
              </ul>
            </div>
            <div className="fin" role="group" aria-label="Price summary">
              <div><span>Subtotal</span><span>{ringgit(quotation.itemSubtotalSen)}</span></div>
              {quotation.shippingChargeSen > 0 && (
                <div><span>Delivery</span><span>{ringgit(quotation.shippingChargeSen)}</span></div>
              )}
              <div className="gt"><span>Grand total</span><span>{ringgit(seen.grandTotalSen)}</span></div>
              {seen.payments.map((payment, at) => (
                <div key={`${payment.paidOn}-${at}`} className="pd">
                  <span>
                    Paid {shortDay.format(new Date(`${payment.paidOn}T00:00:00Z`))}
                    {payment.deposit ? ' (deposit)' : ''}
                  </span>
                  <span>{ringgit(payment.amountSen)}</span>
                </div>
              ))}
              <div className="dp"><span>Balance due</span><span>{ringgit(seen.balanceSen)}</span></div>
            </div>
          </div>

          <p className="thanks">Thank you for choosing {shop.name}.</p>
        </article>
      </main>
    </div>
  )
}
