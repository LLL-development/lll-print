import { useEffect, useId, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { MessageCircle, X } from 'lucide-react'

import { data } from '../../lib/api/source'
import { formatCalendarDate } from '../../lib/dates'
import { ringgit } from '../../lib/money'
import { greetingMessage, whatsAppWith } from '../../lib/whatsApp'
import type { Customer, CustomerHistory as History, Invoice } from '../../lib/types'
import { RecordPayment } from '../orders/RecordPayment'
import { may, me } from '../../lib/access'
import '../../styles/confirm-order.css'
import '../../styles/customers.css'

/**
 * Customer history, laid out like canvas-F CustomerHistory.html: the three
 * totals, the customer's details, then every quotation, invoice and payment.
 * Every figure is the server's; nothing is added up here.
 *
 * <p>Record payment shows only while money is due, and opens the newest
 * invoice that still has a balance.
 */

type Show = 'all' | 'quote' | 'invoice' | 'unpaid' | 'pay'

const SHOW: [Show, string][] = [
  ['all', 'All'],
  ['quote', 'Quotations'],
  ['invoice', 'Invoices'],
  ['unpaid', 'Unpaid'],
  ['pay', 'Payments'],
]

const STATE_WORDS: Record<string, string> = {
  draft: 'Draft',
  sent: 'Pending',
  agreed: 'Pending',
  converted: 'Order confirmed',
  cancelled: 'Cancelled',
}

const METHOD_WORDS: Record<string, string> = {
  bank_transfer: 'Bank transfer',
  duitnow: 'DuitNow',
  cash: 'Cash',
}

interface Rec {
  key: string
  t: 'quote' | 'invoice' | 'pay'
  unpaid: boolean
  kind: string
  id: string
  svc: string
  stage: string
  title: string
  meta: string
  amount: string
  status: string
  scls: string
}

function pieces(howMany: number): string {
  return `${howMany} pcs`
}

function recordsOf(history: History): Rec[] {
  const recs: Rec[] = []
  for (const one of history.invoices) {
    const paid = one.paymentState === 'paid'
    recs.push({
      key: `i${one.id}`, t: 'invoice', unpaid: !paid, kind: 'Invoice', id: one.number,
      svc: one.services[0] ?? '', stage: one.stageNow, title: one.jobTitle,
      meta: [`Issued ${formatCalendarDate(one.issuedOn)}`, `Due ${formatCalendarDate(one.dueDate)}`, pieces(one.pieces)].join(' · '),
      amount: ringgit(one.grandTotalSen), status: paid ? 'Paid' : `Due ${ringgit(one.balanceSen)}`, scls: paid ? 'ok' : 'due',
    })
  }
  for (const one of history.quotations) {
    const word = STATE_WORDS[one.state] ?? one.state
    recs.push({
      key: `q${one.id}`, t: 'quote', unpaid: false, kind: 'Quotation', id: one.number,
      svc: one.services[0] ?? '', stage: word, title: one.jobTitle,
      meta: [one.sentOn === null ? 'Not sent' : `Sent ${formatCalendarDate(one.sentOn)}`, pieces(one.pieces)].join(' · '),
      amount: ringgit(one.grandTotalSen), status: word, scls: one.state === 'converted' ? 'ok' : '',
    })
  }
  history.payments.forEach((one, at) => {
    recs.push({
      key: `p${at}`, t: 'pay', unpaid: false, kind: 'Payment', id: one.invoiceNumber,
      svc: METHOD_WORDS[one.method] ?? one.method, stage: one.deposit ? 'Deposit' : 'Payment',
      title: one.deposit ? 'Deposit received' : 'Payment received', meta: formatCalendarDate(one.paidOn),
      amount: ringgit(one.amountSen), status: 'Received', scls: 'mut',
    })
  })
  return recs
}

function matches(rec: Rec, show: Show): boolean {
  return show === 'all' || rec.t === show || (show === 'unpaid' && rec.unpaid)
}

export function CustomerHistory({
  customerId,
  onClose,
  onEdit,
  onNewQuote,
}: {
  customerId: number
  onClose: () => void
  onEdit: (customer: Customer) => void
  onNewQuote: (customer: Customer) => void
}) {
  const titleId = useId()
  const dialog = useRef<HTMLDivElement>(null)
  const [show, setShow] = useState<Show>('all')
  const [paying, setPaying] = useState<Invoice | null>(null)

  const history = useQuery({
    queryKey: ['customer-history', customerId],
    queryFn: () => data.customerHistory(customerId),
  })

  useEffect(() => {
    dialog.current?.focus()
  }, [])

  const found = history.data
  const recs = found === undefined ? [] : recordsOf(found)
  const owing = found?.invoices.find(one => one.balanceSen > 0)

  async function recordPayment() {
    if (owing !== undefined) {
      setPaying(await data.invoice(owing.id))
    }
  }

  if (paying !== null) {
    return (
      <RecordPayment
        invoice={paying}
        onClose={() => {
          setPaying(null)
          void history.refetch()
        }}
      />
    )
  }

  return (
    <div className="nq co cus">
      <div
        ref={dialog}
        className="dlg md"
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
            <h1 id={titleId}>{found?.customer.name ?? 'Customer'}</h1>
            {found?.customer.phone != null && <p className="mono">{found.customer.phone}</p>}
          </div>
          <button type="button" className="cx" title="Close" aria-label="Close" onClick={onClose}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {history.isPending && <div className="cb2"><p className="none">Reading the history...</p></div>}
        {history.isError && <div className="cb2"><p className="none" role="alert">{(history.error as Error).message}</p></div>}

        {found !== undefined && (
          <>
            <div className="ctop">
              {found.customer.phone != null && (
                <a href={whatsAppWith(found.customer.phone, greetingMessage(found.customer.name))} target="_blank" rel="noreferrer">
                  <MessageCircle size={16} strokeWidth={2} aria-hidden="true" />
                  WhatsApp
                </a>
              )}
              {may(me(), 'customers', 'edit') && <button type="button" onClick={() => onEdit(found.customer)}>Edit customer</button>}
              {may(me(), 'documents', 'add') && <button type="button" onClick={() => onNewQuote(found.customer)}>New Quote</button>}
              {owing !== undefined && may(me(), 'documents', 'edit') && (
                <button type="button" className="go2" onClick={() => void recordPayment()}>Record payment</button>
              )}
            </div>

            <div className="cb2">
              <div className="kpis">
                <div className="kpi">
                  <span>Total invoiced</span>
                  <b>{ringgit(found.totalInvoicedSen)}</b>
                  <small>{found.invoiceCount === 1 ? '1 invoice' : `${found.invoiceCount} invoices`}</small>
                </div>
                <div className="kpi">
                  <span>Outstanding</span>
                  <b className={found.outstandingSen > 0 ? 'due' : undefined}>{ringgit(found.outstandingSen)}</b>
                  <small>Still to collect</small>
                </div>
                <div className="kpi">
                  <span>Orders</span>
                  <b>{found.orderCount}</b>
                  <small>
                    {found.quotations.length === 1 ? '1 quotation in total' : `${found.quotations.length} quotations in total`}
                  </small>
                </div>
              </div>

              <dl className="info">
                <dt>Email</dt>
                <dd>{found.customer.email ?? 'Not given'}</dd>
                <dt>Address</dt>
                <dd className="addr">{found.customer.address ?? 'Not given'}</dd>
                <dt>Notes</dt>
                <dd>{found.customer.internalNote ?? 'Not given'}</dd>
              </dl>

              <div className="flt" role="group" aria-label="Show">
                {SHOW.map(([key, label]) => (
                  <button key={key} type="button" aria-pressed={show === key} onClick={() => setShow(key)}>
                    {label} ({recs.filter(rec => matches(rec, key)).length})
                  </button>
                ))}
              </div>

              <div className="recs">
                {recs.filter(rec => matches(rec, show)).map(rec => (
                  <div key={rec.key} className="rec">
                    <div className="tg">
                      <span className="kind">{rec.kind}</span>
                      <span className="id">{rec.id}</span>
                      {rec.svc !== '' && <span>{rec.svc}</span>}
                      <span>&middot; {rec.stage}</span>
                    </div>
                    <div className="amt">{rec.amount}<small className={rec.scls}>{rec.status}</small></div>
                    <div><h3>{rec.title}</h3><div className="meta">{rec.meta}</div></div>
                  </div>
                ))}
                {recs.filter(rec => matches(rec, show)).length === 0 && <p className="none">Nothing here yet.</p>}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
