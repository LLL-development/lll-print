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
import { daysToDue, dueFlag, isLate, needsADeadlineReminder, whatsAppLink } from '../lib/jobs'
import { daysLeft, needsChasing, quoteExpired } from '../lib/reminders'
import type { Customer, Job, Order } from '../lib/types'
import '../styles/reminders.css'

/**
 * What needs chasing, laid out like canvas-F Cards.html.
 *
 * <p>Quotes sent and not answered, and jobs that are late, due today or due
 * tomorrow. The board's Unpaid tab and its Outstanding card join with
 * invoices' payments (build step 3).
 *
 * <p>Dismissing a card hides it until the page is loaded again. There is
 * nowhere on the server to remember a dismissal.
 */

type Narrow = 'all' | 'deadlines' | 'quotes'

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

/** One card: a quote to chase, or a job close to its due date. */
type Card =
  | { kind: 'quote'; key: string; due: string; order: Order }
  | { kind: 'job'; key: string; due: string; job: Job }

export default function RemindersScreen({ today = new Date() }: { today?: Date }) {
  const goTo = useNavigate()
  const [narrow, setNarrow] = useState<Narrow>('all')
  const [looking, setLooking] = useState('')
  const dismissed = useDismissed()

  const orders = useQuery({ queryKey: ['orders'], queryFn: () => data.orders() })
  const jobs = useQuery({ queryKey: ['jobs'], queryFn: () => data.jobs() })
  const customers = useQuery({ queryKey: ['customers'], queryFn: () => data.customers() })

  const phoneOf = useMemo(() => {
    const byId = new Map<number, Customer>()
    for (const customer of customers.data ?? []) {
      byId.set(customer.id, customer)
    }
    return (order: Order) =>
      order.contactId === null ? null : byId.get(order.contactId)?.phone ?? null
  }, [customers.data])

  const cards = useMemo(() => {
    const quotes: Card[] = (orders.data ?? [])
      .filter(order => needsChasing(order, today))
      .map(order => ({ kind: 'quote', key: `q${order.id}`, due: order.dateWanted ?? '9999-99-99', order }))
    const deadlines: Card[] = (jobs.data ?? [])
      .filter(job => needsADeadlineReminder(job, today))
      .map(job => ({ kind: 'job', key: `j${job.id}`, due: job.dueDate, job }))
    return [...deadlines, ...quotes]
      .filter(card => !dismissed.includes(card.key))
      .sort((a, b) => a.due.localeCompare(b.due))
  }, [orders.data, jobs.data, today, dismissed])

  const quoteCards = cards.filter(card => card.kind === 'quote')
  const deadlineCards = cards.filter(card => card.kind === 'job')
  const overdueJobs = deadlineCards.filter(card => card.kind === 'job' && isLate(card.job, today)).length

  const showing = useMemo(() => {
    const wanted = looking.trim().toLowerCase()
    const list = narrow === 'quotes' ? quoteCards : narrow === 'deadlines' ? deadlineCards : cards
    return list.filter(card => {
      if (wanted === '') return true
      const words = card.kind === 'quote'
        ? [card.order.number, card.order.jobTitle, card.order.customerName ?? '']
        : [card.job.number, card.job.jobTitle, card.job.customerName ?? '']
      return words.join(' ').toLowerCase().includes(wanted)
    })
  }, [cards, quoteCards, deadlineCards, narrow, looking])

  return (
    <>
      <PageHead title="Reminders" what="Due date warnings and customer follow-ups" />

      {orders.isError && <p className="refused" role="alert">{(orders.error as Error).message}</p>}

      <StatCards
        columns={3}
        stats={[
          { label: 'Total Alerts', value: String(cards.length), sub: 'Need a follow-up' },
          { label: 'Overdue Jobs', value: String(overdueJobs), sub: 'Past the due date', due: overdueJobs > 0 },
          { label: 'Pending Feedback', value: String(quoteCards.length), sub: 'Quotes sent, no answer' },
        ]}
      />

      <div className="bar">
        <Segmented
          label="Narrow the list"
          choices={[
            { value: 'all', label: `All Reminders (${cards.length})` },
            { value: 'deadlines', label: `Job Deadlines (${deadlineCards.length})` },
            { value: 'quotes', label: `Quote Follow-ups (${quoteCards.length})` },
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
          {showing.map(card => (card.kind === 'quote'
            ? (
                <QuoteCard
                  key={card.key}
                  order={card.order}
                  today={today}
                  phone={phoneOf(card.order)}
                  onOpen={() => goTo(`/orders/${card.order.id}`)}
                  onDismiss={() => dismiss(card.key)}
                />
              )
            : (
                <JobCard
                  key={card.key}
                  job={card.job}
                  today={today}
                  onOpen={() => goTo(`/jobs/${card.job.id}`)}
                  onDismiss={() => dismiss(card.key)}
                />
              )))}
        </ul>
      )}
    </>
  )
}

function QuoteCard({
  order,
  today,
  phone,
  onOpen,
  onDismiss,
}: {
  order: Order
  today: Date
  phone: string | null
  onOpen: () => void
  onDismiss: () => void
}) {
  const badge = badgeOf(order, today)
  const left = daysLeft(order, today)
  return (
    <li className="rcard">
      <div className="rtop">
        <Badge tone={badge.late ? 'due' : undefined}>{badge.word}</Badge>
        <Button variant="text" aria-label={`Dismiss ${order.number}`} onClick={onDismiss}>Dismiss</Button>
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
          <a className="sbtn" href={whatsAppLink(phone)} target="_blank" rel="noreferrer">
            <MessageCircle size={15} strokeWidth={2} aria-hidden="true" />
            WhatsApp
          </a>
        )}
        <Button onClick={onOpen}>Open order</Button>
      </div>
    </li>
  )
}

function JobCard({
  job,
  today,
  onOpen,
  onDismiss,
}: {
  job: Job
  today: Date
  onOpen: () => void
  onDismiss: () => void
}) {
  const flag = dueFlag(job, today)
  const late = isLate(job, today)
  // On the board, due today is magenta on Reminders too: it must go out today.
  const urgent = daysToDue(job, today) <= 0
  return (
    <li className={late ? 'rcard late' : 'rcard'}>
      <div className="rtop">
        <Badge tone={urgent ? 'due' : undefined}>{flag?.word ?? 'Due soon'}</Badge>
        <Button variant="text" aria-label={`Dismiss ${job.number}`} onClick={onDismiss}>Dismiss</Button>
      </div>

      <h2 className="rname">{job.jobTitle}</h2>
      <p className="rmeta">
        <span className="mono">{job.number}</span> &middot; <b>{job.customerName ?? 'No customer'}</b>
      </p>

      <dl className="rbox">
        <div className="rline">
          <dt>Current stage</dt>
          <dd>{job.stageNow}</dd>
        </div>
        <div className="rline">
          <dt>Due date</dt>
          <dd className={urgent ? 'due' : undefined}>{formatCalendarDate(job.dueDate)}</dd>
        </div>
      </dl>

      <div className="ract">
        {job.customerPhone !== null && (
          <a className="sbtn" href={whatsAppLink(job.customerPhone)} target="_blank" rel="noreferrer">
            <MessageCircle size={15} strokeWidth={2} aria-hidden="true" />
            WhatsApp
          </a>
        )}
        <Button onClick={onOpen}>Open job</Button>
      </div>
    </li>
  )
}
