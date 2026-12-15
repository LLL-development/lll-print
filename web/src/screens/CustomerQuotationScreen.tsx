import { useQuery } from '@tanstack/react-query'
import { Download, MessageCircle } from 'lucide-react'

import SizeGrid from '../components/orders/SizeGrid'
import { formatCalendarDate } from '../lib/dates'
import { ringgit } from '../lib/money'
import { formatPhone } from '../lib/phone'
import { data } from '../lib/api/source'
import type { Line } from '../lib/types'

import { quotationTermsOf } from '../lib/terms'
import { agreeMessage, whatsAppWith } from '../lib/whatsApp'
import '../styles/customer-quote.css'

/**
 * What the customer sees when they open the link the shop sent them (FR-2.4),
 * laid out like canvas-F CustomerQuote.html.
 *
 * <p>No sign in, no account, and nothing else reachable from here. One link
 * opens one quotation. There is no Accept button: the customer replies on
 * WhatsApp and the shop confirms the order.
 *
 * <p>Everything on this page came from the one reply the server built for a
 * customer. Nothing written for the shop is in it, and **no money is worked
 * out here**: every price and total is the server's.
 *
 * <p>Left off: tax, deposit to pay and balance, which belong on the invoice.
 */

const PART: Record<string, string> = {
  price_per_piece: 'Base price per piece',
  specification: 'For the whole order',
  garment_group_option: 'Style option',
  size_option: 'Size',
  order_charge: 'Charge',
}

export default function CustomerQuotationScreen({ token }: { token: string }) {
  const quotation = useQuery({
    queryKey: ['customer-quotation', token],
    queryFn: () => data.customerQuotation(token),
  })

  if (quotation.isPending) {
    return <div className="cq"><p className="cq-wait">Opening the quotation...</p></div>
  }

  if (quotation.isError) {
    return (
      <div className="cq">
        <main className="wrap">
          <p className="cq-refused" role="alert">{(quotation.error as Error).message}</p>
        </main>
      </div>
    )
  }

  const seen = quotation.data
  const { shop } = seen
  const specification = (kind: string) => seen.specifications.find(one => one.kind === kind)?.name
  const service = specification('printing_method')
  const material = specification('material')

  // RM 0.00 lines are left out of the price table (free options such as
  // Sublimation, Roundneck or Short sleeve, and size lines). They are the
  // shop's own workings; the size table below already shows every size and
  // how many.
  const free = (line: Line) => line.amountSen === 0
  const shown = seen.workings.filter(line => !free(line))

  return (
    <div className="cq">
      <div className="reg" aria-hidden="true"><i className="c" /><i className="m" /><i className="y" /><i className="k" /></div>

      <header className="bar">
        <div className="bar-in">
          <div className="shop">
            <span className="logo" aria-hidden="true">{shop.name.charAt(0).toUpperCase()}</span>
            <b>{shop.name}</b>
          </div>
          <div className="acts">
            {shop.phone !== null && (
              <a className="obtn" href={whatsAppWith(shop.phone, agreeMessage(seen.number))} target="_blank" rel="noreferrer">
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
        {/* Past its date the page still opens, but says plainly the price may not stand. */}
        {seen.validityDatePassed && seen.validUntil !== null && (
          <div className="expired" role="status">
            <b className="xtag">Tamat tempoh / Expired</b>
            <span>
              Prices may have changed. Please ask us for a new quotation.
              {' '}(Valid until {formatCalendarDate(seen.validUntil)}.)
            </span>
          </div>
        )}

        <article className="doc" aria-labelledby="cq-title">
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
              <div className="k">Official estimate</div>
              <h1 id="cq-title">Quotation</h1>
              <dl className="meta">
                <dt>Quote no.</dt>
                <dd className="mono">{seen.number}</dd>
                {seen.issuedOn != null && (
                  <>
                    <dt>Issue date</dt>
                    <dd>{formatCalendarDate(seen.issuedOn)}</dd>
                  </>
                )}
                {seen.validUntil !== null && (
                  <>
                    <dt>Valid until</dt>
                    <dd>{formatCalendarDate(seen.validUntil)}</dd>
                  </>
                )}
              </dl>
            </div>
          </div>

          <div className="two">
            <div className="blk">
              <div className="k">Bill to</div>
              <p><b>{seen.customerName ?? 'Customer'}</b></p>
              {seen.customerPhone != null && <p>{formatPhone(seen.customerPhone)}</p>}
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
                <dd>{seen.jobTitle}</dd>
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
                <dd>{seen.pieces} pcs</dd>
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
                      {/* On a phone the line stacks: "qty x unit price" under the description. */}
                      <span className="times" aria-hidden="true">{line.howMany} x </span>
                      {ringgit(line.eachSen)}
                    </td>
                    <td className="n amt">{ringgit(line.amountSen)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section className="sz" aria-labelledby="cq-sizes">
            <div className="k"><span id="cq-sizes">Size &amp; quantity</span><span>Total {seen.pieces} pcs</span></div>
            <SizeGrid groups={seen.garmentGroups} />
          </section>

          <div className="bottom">
            <div className="terms">
              <div className="k">Payment</div>
              <p>To confirm, reply to us on WhatsApp.</p>
              <div className="k">Terms &amp; conditions</div>
              <ul>
                {quotationTermsOf(shop.terms, seen.validUntil).map(term => <li key={term}>{term}</li>)}
                {shop.colourDisclaimer !== null && <li>{shop.colourDisclaimer}</li>}
              </ul>
            </div>
            <div className="fin" role="group" aria-label="Price summary">
              <div><span>Subtotal</span><span>{ringgit(seen.itemSubtotalSen)}</span></div>
              {seen.shippingChargeSen > 0 && (
                <div><span>Delivery</span><span>{ringgit(seen.shippingChargeSen)}</span></div>
              )}
              <div className="gt"><span>Grand total</span><span>{ringgit(seen.grandTotalSen)}</span></div>
            </div>
          </div>

          <p className="thanks">Thank you for choosing {shop.name}.</p>
        </article>
      </main>
    </div>
  )
}
