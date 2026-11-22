import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { BellRing, CheckCircle2, MessageCircle, RefreshCw, Search } from 'lucide-react'

import { Alert, Alerts, Chip, Chips, PageHead } from '../components/layout/Frame'
import { data } from '../lib/api/source'
import type { Customer, Order } from '../lib/types'

/**
 * What needs chasing.
 *
 * <p>Built to the shape of the reference's own chasing screen: a heading, a
 * row of numbers laid out figure-first, a strip of chips that narrow the list,
 * and then the things themselves as cards rather than rows. A card carries how
 * urgent it is, the job, the customer, where it has got to, and the two things
 * you would actually do about it.
 *
 * <p>Theirs is driven by production deadlines and stock. Ours is driven by the
 * only two things this shop can be late on today: an order sent and not
 * answered, and an order whose day has passed.
 *
 * <p>Dismissing a card hides it until the page is loaded again. There is
 * nowhere on the server to remember a dismissal, and inventing a store for one
 * is not a thing to do inside a screen.
 */

type Narrow = 'all' | 'overdue' | 'soon' | 'quiet'

const soonInDays = 7

function startOfDay(when: Date): Date {
  return new Date(when.getFullYear(), when.getMonth(), when.getDate())
}

/** How many whole days until the customer wants it. Negative means past. */
function daysLeft(order: Order, today: Date): number | null {
  if (order.dateWanted === null) {
    return null
  }
  const wanted = new Date(`${order.dateWanted}T00:00:00`)
  if (Number.isNaN(wanted.getTime())) {
    return null
  }
  return Math.round((wanted.getTime() - startOfDay(today).getTime()) / 86_400_000)
}

function isOverdue(order: Order, today: Date): boolean {
  const left = daysLeft(order, today)
  return left !== null && left < 0
}

function isSoon(order: Order, today: Date): boolean {
  const left = daysLeft(order, today)
  return left !== null && left >= 0 && left <= soonInDays
}

/**
 * Sent and unanswered, plus anything already past its day. A draft that has
 * gone past its day is the shop's problem too, even though nobody has been
 * asked to answer it yet.
 */
function needsChasing(order: Order, today: Date): boolean {
  if (order.state === 'sent') {
    return true
  }
  return order.state === 'draft' && isOverdue(order, today)
}

function urgency(order: Order, today: Date): { word: string; ink: string } {
  const left = daysLeft(order, today)
  if (left === null) {
    return { word: 'No date', ink: 'quiet' }
  }
  if (left < 0) {
    return { word: 'Overdue', ink: 'late' }
  }
  if (left === 0) {
    return { word: 'Today', ink: 'soon' }
  }
  if (left <= soonInDays) {
    return { word: `${left} ${left === 1 ? 'day' : 'days'} left`, ink: 'soon' }
  }
  return { word: 'Waiting', ink: 'quiet' }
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
  const [dismissed, setDismissed] = useState<number[]>([])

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

  const counted = useMemo(
    () => ({
      all: chasing.length,
      overdue: chasing.filter(order => isOverdue(order, today)).length,
      soon: chasing.filter(order => isSoon(order, today)).length,
      quiet: chasing.filter(order => order.state === 'sent').length,
    }),
    [chasing, today],
  )

  const showing = useMemo(() => {
    const wanted = looking.trim().toLowerCase()
    return chasing.filter(order => {
      if (narrow === 'overdue' && !isOverdue(order, today)) return false
      if (narrow === 'soon' && !isSoon(order, today)) return false
      if (narrow === 'quiet' && order.state !== 'sent') return false
      if (wanted === '') return true
      return [order.number, order.jobTitle, order.customerName ?? '']
        .join(' ')
        .toLowerCase()
        .includes(wanted)
    })
  }, [chasing, narrow, looking, today])

  return (
    <>
      <PageHead
        icon={BellRing}
        title="Reminders"
        what="Orders waiting on a customer, and orders past their date."
        actions={
          <button
            type="button"
            className="plain"
            onClick={() => void orders.refetch()}
            disabled={orders.isFetching}
          >
            <RefreshCw size={16} />
            Look again
          </button>
        }
      />

      {orders.isError && (
        <p className="notice notice-refused">{(orders.error as Error).message}</p>
      )}

      <Alerts>
        <Alert figure={counted.all} kind="To chase" means="All of them" ink="all" />
        <Alert figure={counted.overdue} kind="Overdue" means="Past the date" ink="late" />
        <Alert figure={counted.soon} kind="Due soon" means="Within a week" ink="soon" />
        <Alert figure={counted.quiet} kind="No answer" means="Sent, gone quiet" ink="quiet" />
      </Alerts>

      <div className="sifter">
        <Chips>
          <Chip
            label="All"
            count={counted.all}
            chosen={narrow === 'all'}
            onChoose={() => setNarrow('all')}
          />
          <Chip
            label="Overdue"
            count={counted.overdue}
            chosen={narrow === 'overdue'}
            onChoose={() => setNarrow('overdue')}
          />
          <Chip
            label="Due soon"
            count={counted.soon}
            chosen={narrow === 'soon'}
            onChoose={() => setNarrow('soon')}
          />
          <Chip
            label="No answer"
            count={counted.quiet}
            chosen={narrow === 'quiet'}
            onChoose={() => setNarrow('quiet')}
          />
        </Chips>
        <div className="looking-box">
          <Search size={16} />
          <input
            type="search"
            className="looking"
            value={looking}
            placeholder="Find by number, job name or customer"
            aria-label="Find something to chase"
            onChange={event => setLooking(event.target.value)}
          />
        </div>
      </div>

      {showing.length === 0 ? (
        <div className="nothing-here">
          <CheckCircle2 size={28} />
          <p>
            {counted.all === 0
              ? 'Nothing to chase. Every order has been answered.'
              : 'Nothing matches. Clear the box, or press All.'}
          </p>
        </div>
      ) : (
        <ul className="chase-list">
          {showing.map(order => {
            const how = urgency(order, today)
            const phone = phoneOf(order)
            return (
              <li key={order.id} className={`chase chase-${how.ink}`}>
                <header className="chase-head">
                  <span className={`state state-${how.ink === 'late' ? 'late' : 'sent'}`}>
                    {how.word}
                  </span>
                  <button
                    type="button"
                    className="chase-dismiss"
                    onClick={() => setDismissed(gone => [...gone, order.id])}
                  >
                    Dismiss
                  </button>
                </header>

                <h2 className="chase-job">{order.jobTitle}</h2>
                <p className="chase-who">
                  {order.customerName ?? 'No customer yet'} &middot; {order.number}
                </p>

                <div className="chase-box">
                  <span>
                    <span className="chase-label">Where it is</span>
                    {order.state === 'sent' ? 'Pending' : 'Draft'}
                  </span>
                  <span>
                    <span className="chase-label">Wanted</span>
                    {order.dateWanted ?? '—'}
                  </span>
                </div>

                <footer className="chase-acts">
                  {phone === null ? (
                    <button type="button" className="plain" disabled title="No phone on file">
                      <MessageCircle size={16} />
                      WhatsApp
                    </button>
                  ) : (
                    <a
                      className="plain chase-whatsapp"
                      href={whatsApp(phone)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle size={16} />
                      WhatsApp
                    </a>
                  )}
                  <button
                    type="button"
                    className="primary"
                    onClick={() => goTo(`/orders/${order.id}`)}
                  >
                    Open the order
                  </button>
                </footer>
              </li>
            )
          })}
        </ul>
      )}

      {dismissed.length > 0 && (
        <p className="quiet">
          {dismissed.length} hidden. Dismissing lasts until the page is loaded again.
        </p>
      )}
    </>
  )
}
