import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { Banknote, Check, CheckCircle2, ChevronDown, FileText, Loader2, MessageCircle, MoreVertical, Plus, XCircle } from 'lucide-react'

import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Confirm } from '../components/ui/Confirm'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHead } from '../components/ui/PageHead'
import { SearchField } from '../components/ui/SearchField'
import { Segmented } from '../components/ui/Segmented'
import { Sheet } from '../components/ui/Sheet'
import { StatCards } from '../components/ui/StatCards'
import { ringgit } from '../lib/money'
import { data } from '../lib/api/source'
import { ConfirmOrder } from '../components/orders/ConfirmOrder'
import { RecordPayment } from '../components/orders/RecordPayment'
import { formatCalendarDate } from '../lib/dates'
import { customerLink, invoiceLink } from '../lib/customerLink'
import { quoteExpired } from '../lib/reminders'
import { greetingMessage, invoiceMessage, quotationMessage, whatsAppWith } from '../lib/whatsApp'
import { may, me } from '../lib/access'
import { useSubmit } from '../lib/useSubmit'
import type { Customer, Invoice, Order } from '../lib/types'
import '../styles/documents.css'

/**
 * Documents, laid out like canvas-F Orders.html: Quotations and Invoices.
 *
 * <p>Left off until the server has what they need: on Quotations, the Date
 * column and the time filter (the list does not carry the day a quote was
 * sent), the Service column and the Total pieces card (the list does not carry
 * print methods or pieces). The row's more menu holds only Confirm order, on a
 * sent quotation; edit and cancel are not built. On Invoices, the time filter
 * and the more menu (open order, copy invoice link) are left off; View invoice
 * opens the customer's page and Record payment shows while money is due.
 *
 * <p>The two money cards add up the totals the server already worked out for
 * each quotation. Nothing is priced here.
 */

/**
 * The name a brand new order carries until it is given a real one.
 *
 * <p>Pressing New Quote opens the form straight away, as the reference does,
 * rather than stopping first to ask what the order is called. The server will
 * not accept a blank job title, so the order starts with this.
 */

/** The words the old order screen still uses. Documents uses the board's own below. */
const inPlainWords: Record<string, string> = {
  draft: 'Draft',
  sent: 'Pending',
  agreed: 'Accepted',
  converted: 'Converted',
  cancelled: 'Cancelled',
}

export function State({ state }: { state: string }) {
  return <span className={`state state-${state}`}>{inPlainWords[state] ?? state}</span>
}

const badgeOf: Record<string, { word: string; tone?: 'quiet' | 'solid' }> = {
  draft: { word: 'Draft', tone: 'quiet' },
  sent: { word: 'Pending' },
  agreed: { word: 'Accepted' },
  converted: { word: 'Order confirmed', tone: 'solid' },
  cancelled: { word: 'Cancelled', tone: 'quiet' },
}

type Kind = 'quotes' | 'invoices'

type Paying = 'all' | 'unpaid' | 'part_paid' | 'paid'

const payings: { value: Paying; label: string }[] = [
  { value: 'all', label: 'All Payments' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'part_paid', label: 'Part paid' },
  { value: 'paid', label: 'Paid' },
]

function invoicesWord(count: number): string {
  return `${count} ${count === 1 ? 'invoice' : 'invoices'}`
}

type Narrow = 'all' | 'draft' | 'sent' | 'expired' | 'converted' | 'cancelled'

const narrowings: { value: Narrow; label: string }[] = [
  { value: 'all', label: 'All Status' },
  { value: 'draft', label: 'Draft' },
  { value: 'sent', label: 'Pending' },
  { value: 'expired', label: 'Expired' },
  { value: 'converted', label: 'Order confirmed' },
  { value: 'cancelled', label: 'Cancelled' },
]

function quotesWord(count: number): string {
  return `${count} ${count === 1 ? 'quote' : 'quotes'}`
}

function totalOf(orders: Order[]): string {
  return ringgit(orders.reduce((sum, order) => sum + order.grandTotalSen, 0))
}

type MenuItem = { label: string; onPick: () => void; warn?: boolean }

/**
 * The row's more menu. Every row has one, so the action columns line up; it
 * holds only what applies to that row.
 */
function RowMenu({ open, onToggle, items }: {
  open: boolean
  onToggle: (open: boolean) => void
  items: MenuItem[]
}) {
  const wrap = useRef<HTMLSpanElement>(null)

  // Closes on Escape from anywhere, a click outside, or another popup opening
  // (which also starts with a click outside this menu).
  useEffect(() => {
    if (!open) {
      return
    }
    function outside(event: MouseEvent) {
      if (!wrap.current?.contains(event.target as Node)) {
        onToggle(false)
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onToggle(false)
      }
    }
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open, onToggle])

  return (
    <span className="more" ref={wrap}>
      <button
        type="button"
        className="ibtn"
        title="More actions"
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => onToggle(!open)}
      >
        <MoreVertical size={18} strokeWidth={2} aria-hidden="true" />
      </button>
      {open && (
        <div className="umenu" role="menu">
          {items.map(item => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={item.warn === true ? 'warn' : undefined}
              onClick={() => {
                onToggle(false)
                item.onPick()
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </span>
  )
}

const gap = <span className="gap" aria-hidden="true" />

export default function OrdersScreen({ today = new Date() }: { today?: Date }) {
  const goTo = useNavigate()
  const [looking, setLooking] = useState('')
  const [narrow, setNarrow] = useState<Narrow>('all')
  const [kind, setKind] = useState<Kind>('quotes')
  const [paying, setPaying] = useState<Paying>('all')
  const [menuFor, setMenuFor] = useState<number | null>(null)
  const [confirming, setConfirming] = useState<Order | null>(null)

  // The row's own Order has no pieces/specifications (the list does not carry
  // them); Confirm order needs the full one to show the service and quantity.
  // While it loads, that row's button shows busy and every Confirm order waits;
  // a failed load says so above the list.
  const [loadingConfirm, setLoadingConfirm] = useState<number | null>(null)
  const [notOpened, setNotOpened] = useState<string | null>(null)
  async function openConfirm(id: number) {
    if (loadingConfirm !== null) {
      return
    }
    setLoadingConfirm(id)
    setNotOpened(null)
    try {
      setConfirming(await data.order(id))
    } catch (failed) {
      const why = failed instanceof Error && failed.message !== '' ? ` ${failed.message}` : ''
      setNotOpened(`Confirm order could not open.${why} Try again.`)
    } finally {
      setLoadingConfirm(null)
    }
  }
  const [payingFor, setPayingFor] = useState<number | null>(null)
  const [deletingDraft, setDeletingDraft] = useState<Order | null>(null)

  const orders = useQuery({ queryKey: ['orders'], queryFn: () => data.orders() })
  const customers = useQuery({ queryKey: ['customers'], queryFn: () => data.customers() })
  const invoices = useQuery({ queryKey: ['invoices'], queryFn: () => data.invoices() })

  const phoneOf = useMemo(() => {
    const byId = new Map<number, Customer>()
    for (const customer of customers.data ?? []) {
      byId.set(customer.id, customer)
    }
    return (order: Order) =>
      order.contactId === null ? null : byId.get(order.contactId)?.phone ?? null
  }, [customers.data])


  const all = useMemo(() => orders.data ?? [], [orders.data])
  const waiting = all.filter(order => order.state === 'sent')

  const showing = useMemo(() => {
    const wanted = looking.trim().toLowerCase()
    return all.filter(order => {
      if (narrow === 'expired' ? !quoteExpired(order, today) : narrow !== 'all' && order.state !== narrow) {
        return false
      }
      // Pending is a sent quote still waiting. An expired one shows only
      // under Expired, the same as its pill.
      if (narrow === 'sent' && quoteExpired(order, today)) {
        return false
      }
      if (wanted === '') {
        return true
      }
      return [order.number, order.jobTitle, order.customerName ?? '']
        .join(' ')
        .toLowerCase()
        .includes(wanted)
    })
  }, [all, looking, narrow, today])

  const allInvoices = useMemo(() => invoices.data ?? [], [invoices.data])
  const paidInto = payingFor === null ? undefined : allInvoices.find(invoice => invoice.id === payingFor)

  const showingInvoices = useMemo(() => {
    const wanted = looking.trim().toLowerCase()
    return allInvoices.filter(invoice => {
      if (paying !== 'all' && invoice.paymentState !== paying) {
        return false
      }
      return wanted === ''
        || [invoice.number, invoice.jobTitle, invoice.customerName ?? '']
          .join(' ')
          .toLowerCase()
          .includes(wanted)
    })
  }, [allInvoices, looking, paying])

  const open = (order: Order) => goTo(`/orders/${order.id}`)
  const held = useQueryClient()
  const [refused, setRefused] = useState<string | null>(null)
  const removeDraft = useSubmit({
    mutationFn: (order: Order) => data.deleteOrder(order.id),
    onSuccess: async () => {
      setRefused(null)
      await held.invalidateQueries({ queryKey: ['orders'] })
    },
    onError: (notDone: Error) => setRefused(notDone.message),
  })
  const mayDelete = may(me(), 'documents', 'delete')

  const isQuotes = kind === 'quotes'
  const paidUp = allInvoices.filter(invoice => invoice.paymentState === 'paid')
  const owing = allInvoices.filter(invoice => invoice.balanceSen > 0)
  const sumOf = (list: Invoice[], amount: (invoice: Invoice) => number) =>
    ringgit(list.reduce((sum, invoice) => sum + amount(invoice), 0))

  return (
    <>
      <PageHead
        title="Documents"
        what="Quotations & Invoices"
        actions={
          <>
            <Segmented
              label="Show"
              choices={[
                { value: 'quotes', label: 'Quotations', count: all.length },
                { value: 'invoices', label: 'Invoices', count: allInvoices.length },
              ]}
              chosen={kind}
              onChoose={chosen => {
                setKind(chosen)
                setNarrow('all')
                setPaying('all')
                setMenuFor(null)
              }}
            />
            <Button
            onClick={() => goTo('/orders/new')}
          >
            <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
            New Quote
            </Button>
          </>
        }
      />


      {orders.isError && <p className="refused" role="alert">{(orders.error as Error).message}</p>}
      {refused !== null && <p className="refused" role="alert">{refused}</p>}
      {notOpened !== null && <p className="refused" role="alert">{notOpened}</p>}

      {!isQuotes && (
        <StatCards
          label="Totals"
          columns={3}
          stats={[
            {
              label: 'Total invoiced',
              count: invoicesWord(allInvoices.length),
              value: sumOf(allInvoices, invoice => invoice.grandTotalSen),
              sub: 'All invoices',
            },
            {
              label: 'Paid',
              count: `${paidUp.length} paid`,
              value: sumOf(allInvoices, invoice => invoice.paidSen),
              sub: 'Money received, deposits included',
            },
            {
              label: 'Unpaid',
              count: `${owing.length} due`,
              value: sumOf(owing, invoice => invoice.balanceSen),
              sub: 'Still to collect',
              due: true,
            },
          ]}
        />
      )}

      {isQuotes && <StatCards
        label="Totals"
        columns={2}
        stats={[
          { label: 'Total quoted', count: quotesWord(all.length), value: totalOf(all), sub: 'All quotations' },
          {
            label: 'Waiting on customer',
            count: quotesWord(waiting.length),
            value: totalOf(waiting),
            sub: 'Sent, not confirmed yet',
          },
        ]}
      />}

      <Sheet>
        <div className="filters">
          <SearchField
            label="Search documents"
            value={looking}
            onChange={setLooking}
            placeholder="Search by ID, customer name, or title..."
          />
          {isQuotes ? (
            <label className="sel">
              <span className="sr">Quote status</span>
              <select value={narrow} onChange={event => setNarrow(event.target.value as Narrow)}>
                {narrowings.map(({ value, label }) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <ChevronDown size={14} strokeWidth={2.2} aria-hidden="true" />
            </label>
          ) : (
            <label className="sel">
              <span className="sr">Payment</span>
              <select value={paying} onChange={event => setPaying(event.target.value as Paying)}>
                {payings.map(({ value, label }) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <ChevronDown size={14} strokeWidth={2.2} aria-hidden="true" />
            </label>
          )}
        </div>
      </Sheet>

      {!isQuotes && (
        <InvoiceList invoices={invoices} all={allInvoices} showing={showingInvoices} onPay={setPayingFor} />
      )}

      {isQuotes && <section className="sheet" aria-label="Quotations">
        {orders.isPending && <EmptyState>Reading the quotations...</EmptyState>}

        {orders.data !== undefined && all.length === 0 && (
          <EmptyState>No quotations yet. Press New Quote to start one.</EmptyState>
        )}

        {all.length > 0 && showing.length === 0 && (
          <EmptyState>No quotations found. Try another search, or set the status back to All Status.</EmptyState>
        )}

        {showing.length > 0 && (
          <div className="tbl">
            <table className="docs">
              <thead>
                <tr>
                  <th scope="col">Doc ID</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Title</th>
                  <th scope="col" className="num">Amount</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num">Actions</th>
                </tr>
              </thead>
              <tbody>
                {showing.map(order => {
                  const draft = order.state === 'draft'
                  const badge = badgeOf[order.state] ?? { word: order.state }
                  const phone = phoneOf(order)
                  return (
                    <tr
                      key={order.id}
                      className="go"
                      // A click anywhere on the row opens the popup. The Q number and
                      // title buttons stay for the keyboard; links, buttons and the
                      // Actions cell keep doing only their own job.
                      onClick={event => {
                        if (!(event.target as Element).closest('a, button, .acts')) {
                          open(order)
                        }
                      }}
                    >
                      <td>
                        <button type="button" className="docid" onClick={() => open(order)}>
                          {order.number}
                        </button>
                      </td>
                      <td>
                        {order.customerName === null
                          ? <span className="muted">Not chosen yet</span>
                          : <span className="cust">{order.customerName}</span>}
                      </td>
                      <td className="job">
                        <button type="button" className="jobtitle" onClick={() => open(order)}>
                          {order.jobTitle}
                        </button>
                      </td>
                      <td className="num amt">{ringgit(order.grandTotalSen)}</td>
                      <td>
                        {/* An expired quote shows only Expired, not Pending as well. */}
                        {quoteExpired(order, today)
                          ? <Badge tone="due">Expired</Badge>
                          : <Badge tone={badge.tone}>{badge.word}</Badge>}
                      </td>
                      <td>
                        {/* Same four slots on every row: WhatsApp, View / Print,
                            Confirm order, more. A slot that does not apply stays empty. */}
                        <div className="acts">
                          {phone === null || draft ? gap : (
                            <a
                              className="ibtn"
                              href={whatsAppWith(phone, order.publicToken === null
                                ? greetingMessage(order.customerName)
                                : quotationMessage(order.customerName, order.number, customerLink(order.publicToken)))}
                              target="_blank"
                              rel="noreferrer"
                              title="Send via WhatsApp"
                              aria-label="Send via WhatsApp"
                            >
                              <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
                            </a>
                          )}
                          {/* The customer's own page, in a new tab. The Q number opens the popup. */}
                          {order.publicToken === null || draft ? gap : (
                            <a
                              className="ibtn"
                              href={customerLink(order.publicToken)}
                              target="_blank"
                              rel="noreferrer"
                              title="View / Print"
                              aria-label="View / Print"
                            >
                              <FileText size={18} strokeWidth={2} aria-hidden="true" />
                            </a>
                          )}
                          {order.state === 'sent' ? (
                            <button
                              type="button"
                              className="ibtn"
                              title={loadingConfirm === order.id ? 'Opening Confirm order' : 'Confirm order'}
                              aria-label="Confirm order"
                              aria-busy={loadingConfirm === order.id}
                              disabled={loadingConfirm !== null}
                              onClick={() => openConfirm(order.id)}
                            >
                              {loadingConfirm === order.id
                                ? <Loader2 className="spin" size={18} strokeWidth={2} aria-hidden="true" />
                                : <CheckCircle2 size={18} strokeWidth={2} aria-hidden="true" />}
                            </button>
                          ) : gap}
                          <RowMenu
                            open={menuFor === order.id}
                            onToggle={isOpen => setMenuFor(isOpen ? order.id : null)}
                            items={[
                              { label: 'View', onPick: () => open(order) },
                              ...(order.state === 'sent' ? [{ label: 'Confirm order', onPick: () => openConfirm(order.id) }] : []),
                              ...(draft && mayDelete ? [{
                                label: 'Delete draft',
                                warn: true,
                                onPick: () => setDeletingDraft(order),
                              }] : []),
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>}

      {confirming !== null && (
        <ConfirmOrder
          order={confirming}
          today={today}
          onClose={() => setConfirming(null)}
          onConfirmed={() => setConfirming(null)}
        />
      )}

      {paidInto !== undefined && (
        <RecordPayment invoice={paidInto} today={today} onClose={() => setPayingFor(null)} />
      )}

      {deletingDraft !== null && (
        <Confirm
          title={`Delete draft ${deletingDraft.number}? This cannot be undone.`}
          danger
          confirmLabel="Delete draft"
          onCancel={() => setDeletingDraft(null)}
          onConfirm={() => {
            removeDraft.mutate(deletingDraft)
            setDeletingDraft(null)
          }}
        />
      )}
    </>
  )
}

/** The Invoices side of Documents, laid out like canvas-F Orders.html. */
function InvoiceList({
  invoices,
  all,
  showing,
  onPay,
}: {
  invoices: { isPending: boolean; isError: boolean; error: Error | null; data?: Invoice[] }
  all: Invoice[]
  showing: Invoice[]
  onPay: (invoiceId: number) => void
}) {
  const [menuFor, setMenuFor] = useState<number | null>(null)
  return (
    <section className="sheet" aria-label="Invoices">
      {invoices.isError && <p className="refused" role="alert">{invoices.error?.message}</p>}

      {invoices.isPending && <EmptyState>Reading the invoices...</EmptyState>}

      {invoices.data !== undefined && all.length === 0 && (
        <EmptyState>No invoices yet. Confirm an order to make one.</EmptyState>
      )}

      {all.length > 0 && showing.length === 0 && (
        <EmptyState>No invoices found. Try another search, or set payment back to All Payments.</EmptyState>
      )}

      {showing.length > 0 && (
        <div className="tbl">
          <table className="docs inv">
            <thead>
              <tr>
                <th scope="col">Doc ID</th>
                <th scope="col">Date</th>
                <th scope="col">Customer</th>
                <th scope="col">Service</th>
                <th scope="col" className="num">Amount</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">Actions</th>
              </tr>
            </thead>
            <tbody>
              {showing.map(invoice => (
                <tr key={invoice.id}>
                  <td><span className="docid">{invoice.number}</span></td>
                  <td>{formatCalendarDate(invoice.issuedOn)}</td>
                  <td>
                    {invoice.customerName === null
                      ? <span className="muted">Not chosen yet</span>
                      : <span className="cust">{invoice.customerName}</span>}
                  </td>
                  <td>
                    <span className="svc">
                      {invoice.services.length === 0
                        ? <span className="muted">Not set</span>
                        : <span className="pill">{invoice.services[0]}</span>}
                      {invoice.services.length > 1 && (
                        <span className="more-svc" title={invoice.services.slice(1).join(', ')}>
                          +{invoice.services.length - 1}
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="num amt">{ringgit(invoice.grandTotalSen)}</td>
                  <td>
                    {invoice.paymentState === 'paid' ? (
                      <Badge tone="solid">
                        <Check size={11} strokeWidth={3} aria-hidden="true" />
                        Paid
                      </Badge>
                    ) : (
                      // Unpaid / Part paid / Paid, as the product rules name them, with the amount still due.
                      <Badge>
                        {invoice.paymentState === 'part_paid' ? 'Part paid' : 'Unpaid'} &middot; Due {ringgit(invoice.balanceSen)}
                      </Badge>
                    )}
                    {/* Amounts and payments stay as they are; a refund is handled outside the system. */}
                    {invoice.jobCancelled === true && (
                      <span className="jobx">
                        <Badge>
                          <XCircle size={11} strokeWidth={3} aria-hidden="true" />
                          Job cancelled
                        </Badge>
                      </span>
                    )}
                  </td>
                  <td>
                    {/* Same four slots as quotations: WhatsApp, View / Print, Record payment, more. */}
                    <div className="acts">
                      {invoice.customerPhone === null ? gap : (
                        <a
                          className="ibtn"
                          href={whatsAppWith(invoice.customerPhone,
                            invoiceMessage(invoice.customerName, invoice.number, invoiceLink(invoice.publicToken)))}
                          target="_blank"
                          rel="noreferrer"
                          title="Send via WhatsApp"
                          aria-label="Send via WhatsApp"
                        >
                          <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
                        </a>
                      )}
                      {/* The customer's own invoice page, in a new tab. */}
                      <a
                        className="ibtn"
                        href={invoiceLink(invoice.publicToken)}
                        target="_blank"
                        rel="noreferrer"
                        title="View / Print"
                        aria-label="View / Print"
                      >
                        <FileText size={18} strokeWidth={2} aria-hidden="true" />
                      </a>
                      {invoice.balanceSen > 0 ? (
                        <button
                          type="button"
                          className="ibtn"
                          title="Record payment"
                          aria-label="Record payment"
                          onClick={() => onPay(invoice.id)}
                        >
                          <Banknote size={18} strokeWidth={2} aria-hidden="true" />
                        </button>
                      ) : gap}
                      <RowMenu
                        open={menuFor === invoice.id}
                        onToggle={isOpen => setMenuFor(isOpen ? invoice.id : null)}
                        items={[
                          { label: 'View', onPick: () => window.open(invoiceLink(invoice.publicToken), '_blank', 'noreferrer') },
                          ...(invoice.balanceSen > 0 ? [{ label: 'Record payment', onPick: () => onPay(invoice.id) }] : []),
                        ]}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
