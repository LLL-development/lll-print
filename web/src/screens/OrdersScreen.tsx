import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { ChevronDown, FileText, MessageCircle, Plus } from 'lucide-react'

import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHead } from '../components/ui/PageHead'
import { SearchField } from '../components/ui/SearchField'
import { Sheet } from '../components/ui/Sheet'
import { StatCards } from '../components/ui/StatCards'
import { ringgit } from '../lib/money'
import { data } from '../lib/api/source'
import { NEW_QUOTE_TITLE } from '../components/orders/orderForm'
import { customerLink } from '../lib/customerLink'
import { quoteExpired } from '../lib/reminders'
import type { Customer, Order } from '../lib/types'
import '../styles/documents.css'

/**
 * Documents, laid out like canvas-F Orders.html. Quotations only for now.
 *
 * <p>Left off until the server has what they need: the Quotations / Invoices
 * toggle (invoices), the Date column and the time filter (the list does not
 * carry the day a quote was sent), the Service column and the Total pieces
 * card (the list does not carry print methods or pieces), and the row's more
 * menu (edit, confirm and cancel are not built).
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
const untitled = NEW_QUOTE_TITLE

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

/**
 * A Malaysian number as WhatsApp wants it: no spaces, no leading nought, the
 * country code in front.
 */
function whatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  const international = digits.startsWith('0') ? `60${digits.slice(1)}` : digits
  return `https://wa.me/${international}`
}

export default function OrdersScreen({ today = new Date() }: { today?: Date }) {
  const goTo = useNavigate()
  const held = useQueryClient()
  const [refused, setRefused] = useState<string | null>(null)
  const [looking, setLooking] = useState('')
  const [narrow, setNarrow] = useState<Narrow>('all')

  const orders = useQuery({ queryKey: ['orders'], queryFn: () => data.orders() })
  const customers = useQuery({ queryKey: ['customers'], queryFn: () => data.customers() })

  const phoneOf = useMemo(() => {
    const byId = new Map<number, Customer>()
    for (const customer of customers.data ?? []) {
      byId.set(customer.id, customer)
    }
    return (order: Order) =>
      order.contactId === null ? null : byId.get(order.contactId)?.phone ?? null
  }, [customers.data])

  const startOrder = useMutation({
    mutationFn: (title: string) => data.startOrder(title),
    onSuccess: async (started: Order) => {
      await held.invalidateQueries({ queryKey: ['orders'] })
      goTo(`/orders/${started.id}`)
    },
    onError: (notStarted: Error) => setRefused(notStarted.message),
  })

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

  const open = (order: Order) => goTo(`/orders/${order.id}`)

  return (
    <>
      <PageHead
        title="Documents"
        what="Quotations"
        actions={
          <Button
            disabled={startOrder.isPending}
            onClick={() => {
              setRefused(null)
              startOrder.mutate(untitled)
            }}
          >
            <Plus size={16} strokeWidth={2.6} aria-hidden="true" />
            New Quote
          </Button>
        }
      />

      {refused !== null && <p className="refused" role="alert">{refused}</p>}

      {orders.isError && <p className="refused" role="alert">{(orders.error as Error).message}</p>}

      <StatCards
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
      />

      <Sheet>
        <div className="filters">
          <SearchField
            label="Search documents"
            value={looking}
            onChange={setLooking}
            placeholder="Search by ID, customer name, or title..."
          />
          <label className="sel">
            <span className="sr">Quote status</span>
            <select value={narrow} onChange={event => setNarrow(event.target.value as Narrow)}>
              {narrowings.map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <ChevronDown size={14} strokeWidth={2.2} aria-hidden="true" />
          </label>
        </div>
      </Sheet>

      <section className="sheet" aria-label="Quotations">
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
                    <tr key={order.id}>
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
                      <td className="job">{order.jobTitle}</td>
                      <td className="num amt">{ringgit(order.grandTotalSen)}</td>
                      <td>
                        {/* An expired quote shows only Expired, not Pending as well. */}
                        {quoteExpired(order, today)
                          ? <Badge tone="due">Expired</Badge>
                          : <Badge tone={badge.tone}>{badge.word}</Badge>}
                      </td>
                      <td>
                        <div className="acts">
                          {draft ? (
                            <Button variant="small" onClick={() => open(order)}>Continue Quote</Button>
                          ) : (
                            <>
                              {phone === null ? (
                                <span className="gap" aria-hidden="true" />
                              ) : (
                                <a
                                  className="ibtn"
                                  href={whatsApp(phone)}
                                  target="_blank"
                                  rel="noreferrer"
                                  aria-label={`WhatsApp ${order.customerName ?? order.number}`}
                                >
                                  <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
                                </a>
                              )}
                              {/* The customer's own page, in a new tab. The Q number opens the popup. */}
                              {order.publicToken === null ? (
                                <span className="gap" aria-hidden="true" />
                              ) : (
                                <a
                                  className="ibtn"
                                  href={customerLink(order.publicToken)}
                                  target="_blank"
                                  rel="noreferrer"
                                  aria-label={`View quotation ${order.number}`}
                                >
                                  <FileText size={18} strokeWidth={2} aria-hidden="true" />
                                </a>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
}
