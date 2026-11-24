import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { MessageCircle } from 'lucide-react'

import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { PageHead } from '../components/ui/PageHead'
import { SearchField } from '../components/ui/SearchField'
import { Segmented } from '../components/ui/Segmented'
import { Sheet } from '../components/ui/Sheet'
import { StatCards } from '../components/ui/StatCards'
import { data } from '../lib/api/source'
import { formatCalendarDate } from '../lib/dates'
import { dismiss, showDismissed, useDismissed } from '../lib/dismissed'
import { daysLeft, needsChasing, quoteExpired } from '../lib/reminders'
import type { Customer, Order } from '../lib/types'
import '../styles/reminders.css'

/**
 * What needs chasing, laid out like canvas-F Cards.html.
 *
 * <p>Only quotes have a data source today, so the board's Job Deadlines and
 * Unpaid tabs and its Outstanding card stay off until print jobs and invoices
 * are built. Overdue Jobs stays at 0 in plain ink, as on the Dashboard.
 *
 * <p>Dismissing a card hides it until the page is loaded again. There is
 * nowhere on the server to remember a dismissal.
 */

type Narrow = 'all' | 'quotes'

function days(count: number): string {
  return `${count} ${count === 1 ? 'day' : 'days'}`
}

/** The badge in the card's corner. Magenta only when something is late. */
function badgeOf(order: Order, today: Date): { word: string; late: boolean } {
  if (quoteExpired(order, today)) {
    return { word: 'Quote expired', late: true }
  }
  const left = daysLeft(order, today)
  if (left !== null && left < 0) {
    return { word: `Late ${days(-left)}`, late: true }
  }
  if (left === 0) {
    return { word: 'Due today', late: true }
  }
  return { word: 'No reply', late: false }
}

/**
 * A Malaysian number as WhatsApp wants it: no spaces, no leading nought, the
 * country code in front. The shop's customers are all Malaysian.
 */
function whatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  const international = digits.startsWith('0') ? `60${digits.slice(1)}` : digits
  return `https://wa.me/${international}`
}

export default function RemindersScreen({ today = new Date() }: { today?: Date }) {
  const goTo = useNavigate()
  const [narrow, setNarrow] = useState<Narrow>('all')
  const [looking, setLooking] = useState('')
  const dismissed = useDismissed()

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

  const chasing = useMemo(
    () =>
      (orders.data ?? [])
        .filter(order => needsChasing(order, today))
        .filter(order => !dismissed.includes(order.id))
        .slice()
        .sort((a, b) => (a.dateWanted ?? '9999-99-99').localeCompare(b.dateWanted ?? '9999-99-99')),
    [orders.data, today, dismissed],
  )

  const quotes = chasing.filter(order => order.state === 'sent')

  const showing = useMemo(() => {
    const wanted = looking.trim().toLowerCase()
    return (narrow === 'quotes' ? quotes : chasing).filter(order => {
      if (wanted === '') return true
      return [order.number, order.jobTitle, order.customerName ?? '']
        .join(' ')
        .toLowerCase()
        .includes(wanted)
    })
  }, [chasing, quotes, narrow, looking])

  return (
    <>
      <PageHead title="Reminders" what="Due date warnings and customer follow-ups" />

      {orders.isError && <p className="refused" role="alert">{(orders.error as Error).message}</p>}

      <StatCards
        columns={3}
        stats={[
          { label: 'Total Alerts', value: String(chasing.length), sub: 'Need a follow-up' },
          // Print jobs are not built yet; this fills in when they are.
          { label: 'Overdue Jobs', value: '0', sub: 'Past the due date' },
          { label: 'Pending Feedback', value: String(quotes.length), sub: 'Quotes sent, no answer' },
        ]}
      />

      <div className="bar">
        <Segmented
          label="Narrow the list"
          choices={[
            { value: 'all', label: `All Reminders (${chasing.length})` },
            { value: 'quotes', label: `Quote Follow-ups (${quotes.length})` },
          ]}
          chosen={narrow}
          onChoose={setNarrow}
        />
        <SearchField
          label="Search reminders"
          value={looking}
          onChange={setLooking}
          placeholder="Search reminders..."
        />
      </div>

      {showing.length === 0 ? (
        <Sheet>
          <EmptyState>
            {looking.trim() === '' ? 'All clear! Nothing to chase.' : 'No reminders match your search.'}
          </EmptyState>
          {dismissed.length > 0 && (
            <div className="restore">
              <Button variant="text" onClick={showDismissed}>Show dismissed</Button>
            </div>
          )}
        </Sheet>
      ) : (
        <ul className="cards">
          {showing.map(order => {
            const badge = badgeOf(order, today)
            const left = daysLeft(order, today)
            const phone = phoneOf(order)
            return (
              <li key={order.id} className="rcard">
                <div className="rtop">
                  <Badge tone={badge.late ? 'due' : undefined}>{badge.word}</Badge>
                  <Button
                    variant="text"
                    aria-label={`Dismiss ${order.number}`}
                    onClick={() => dismiss(order.id)}
                  >
                    Dismiss
                  </Button>
                </div>

                <h2 className="rname">{order.jobTitle}</h2>
                <p className="rmeta">
                  <span className="mono">{order.number}</span> &middot;{' '}
                  <b>{order.customerName ?? 'No customer yet'}</b>
                </p>

                <dl className="rbox">
                  <div className="rline">
                    <dt>Current stage</dt>
                    <dd>{order.state === 'sent' ? 'Quote sent' : 'Draft'}</dd>
                  </div>
                  <div className="rline">
                    <dt>Due date</dt>
                    <dd className={left !== null && left <= 0 ? 'due' : undefined}>
                      {order.dateWanted === null ? 'No date' : formatCalendarDate(order.dateWanted)}
                    </dd>
                  </div>
                </dl>

                <div className="ract">
                  {phone !== null && (
                    <a className="sbtn" href={whatsApp(phone)} target="_blank" rel="noreferrer">
                      <MessageCircle size={15} strokeWidth={2} aria-hidden="true" />
                      WhatsApp
                    </a>
                  )}
                  <Button onClick={() => goTo(`/orders/${order.id}`)}>Open order</Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
