import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { MessageCircle } from 'lucide-react'
import { customerLink, invoiceLink, trackingLink } from '../lib/customerLink'
import { greetingMessage, invoiceMessage, quotationMessage, trackingMessage, whatsAppWith } from '../lib/whatsApp'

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
import {
  daysToDue,
  daysUntil,
  dueFlag,
  isLate,
  needsADeadlineReminder,
  needsAPaymentReminder,
} from '../lib/jobs'
import { RecordPayment } from '../components/orders/RecordPayment'
import { ringgit } from '../lib/money'
import { daysLeft, needsChasing, quoteExpired } from '../lib/reminders'
import type { Customer, Invoice, Job, Order } from '../lib/types'
import { may, mayOpen, me, seesPrices } from '../lib/access'
import '../styles/reminders.css'

/**
 * What needs chasing, laid out like canvas-F Cards.html.
 *
 * <p>Quotes sent and not answered; jobs that are late, due today or due
 * tomorrow; and invoices with money still due by then. Outstanding adds up
 * the balances the server worked out for those unpaid cards.
 *
 * <p>Dismissing a card hides it until the page is loaded again. There is
 * nowhere on the server to remember a dismissal.
 */

type Narrow = 'all' | 'deadlines' | 'unpaid' | 'quotes'

function unpaidBadge(invoice: Invoice, today: Date): string {
  const left = daysUntil(invoice.dueDate, today)
  if (left < 0) {
    return `Unpaid ${days(-left)} late`
  }
  return left === 0 ? 'Payment due today' : `Payment due in ${days(left)}`
}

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
  | { kind: 'unpaid'; key: string; due: string; invoice: Invoice }

export default function RemindersScreen({ today = new Date() }: { today?: Date }) {
  const goTo = useNavigate()
  const [narrow, setNarrow] = useState<Narrow>('all')
  const [looking, setLooking] = useState('')
  const dismissed = useDismissed()

  const orders = useQuery({ queryKey: ['orders'], queryFn: () => data.orders() })
  const jobs = useQuery({ queryKey: ['jobs'], queryFn: () => data.jobs() })
  // Without "Can see prices" there is no Unpaid tab and no Outstanding (BUILD_PLAN step 7).
  const prices = seesPrices(me())
  const invoices = useQuery({ queryKey: ['invoices'], queryFn: () => data.invoices(), enabled: prices })
  const [payingFor, setPayingFor] = useState<number | null>(null)
  const customers = useQuery({
    queryKey: ['customers'],
    queryFn: () => data.customers(),
    enabled: mayOpen(me(), 'customers') || mayOpen(me(), 'documents'),
  })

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
    const unpaid: Card[] = (invoices.data ?? [])
      .filter(invoice => needsAPaymentReminder(invoice, today))
      .map(invoice => ({ kind: 'unpaid', key: `i${invoice.id}`, due: invoice.dueDate, invoice }))
    return [...deadlines, ...unpaid, ...quotes]
      .filter(card => !dismissed.includes(card.key))
      .sort((a, b) => a.due.localeCompare(b.due))
  }, [orders.data, jobs.data, invoices.data, today, dismissed])

  const quoteCards = cards.filter(card => card.kind === 'quote')
  const deadlineCards = cards.filter(card => card.kind === 'job')
  const unpaidInvoices = cards.flatMap(card => (card.kind === 'unpaid' ? [card.invoice] : []))
  const overdueJobs = deadlineCards.filter(card => card.kind === 'job' && isLate(card.job, today)).length
  const outstanding = unpaidInvoices.reduce((sum, invoice) => sum + invoice.balanceSen, 0)
  const paidInto = payingFor === null ? undefined : (invoices.data ?? []).find(invoice => invoice.id === payingFor)

  const showing = useMemo(() => {
    const wanted = looking.trim().toLowerCase()
    const list = cards.filter(card => narrow === 'all'
      || (narrow === 'quotes' && card.kind === 'quote')
      || (narrow === 'deadlines' && card.kind === 'job')
      || (narrow === 'unpaid' && card.kind === 'unpaid'))
    return list.filter(card => {
      if (wanted === '') return true
      const words = card.kind === 'quote'
        ? [card.order.number, card.order.jobTitle, card.order.customerName ?? '']
        : card.kind === 'job'
          ? [card.job.number, card.job.jobTitle, card.job.customerName ?? '']
          : [card.invoice.number, card.invoice.jobTitle, card.invoice.customerName ?? '']
      return words.join(' ').toLowerCase().includes(wanted)
    })
  }, [cards, narrow, looking])

  return (
    <>
      <PageHead title="Reminders" what="Due date warnings and customer follow-ups" />

      {orders.isError && <p className="refused" role="alert">{(orders.error as Error).message}</p>}

      <StatCards
        stats={[
          { label: 'Total Alerts', value: String(cards.length), sub: 'Need a follow-up' },
          { label: 'Overdue Jobs', value: String(overdueJobs), sub: 'Past the due date', due: overdueJobs > 0 },
          ...(prices ? [{
            label: 'Outstanding',
            value: ringgit(outstanding),
            sub: `${unpaidInvoices.length} unpaid ${unpaidInvoices.length === 1 ? 'invoice' : 'invoices'}`,
          }] : []),
          { label: 'Pending Feedback', value: String(quoteCards.length), sub: 'Quotes sent, no answer' },
        ]}
      />

      <div className="bar">
        <Segmented
          label="Narrow the list"
          choices={[
            { value: 'all', label: `All Reminders (${cards.length})` },
            { value: 'deadlines', label: `Job Deadlines (${deadlineCards.length})` },
            ...(prices ? [{ value: 'unpaid' as const, label: `Unpaid (${unpaidInvoices.length})` }] : []),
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
          {showing.map(card => {
            if (card.kind === 'quote') {
              return (
                <QuoteCard
                  key={card.key}
                  order={card.order}
                  today={today}
                  phone={phoneOf(card.order)}
                  // Only buttons the person can use: Open order needs Documents.
                  onOpen={mayOpen(me(), 'documents') ? () => goTo(`/orders/${card.order.id}`) : undefined}
                  onDismiss={() => dismiss(card.key)}
                />
              )
            }
            if (card.kind === 'job') {
              return (
                <JobCard
                  key={card.key}
                  job={card.job}
                  today={today}
                  onOpen={mayOpen(me(), 'print_jobs') ? () => goTo(`/jobs/${card.job.id}`) : undefined}
                  onDismiss={() => dismiss(card.key)}
                />
              )
            }
            return (
              <UnpaidCard
                key={card.key}
                invoice={card.invoice}
                today={today}
                onPay={may(me(), 'documents', 'edit') && seesPrices(me()) ? () => setPayingFor(card.invoice.id) : undefined}
                onDismiss={() => dismiss(card.key)}
              />
            )
          })}
        </ul>
      )}

      {paidInto !== undefined && (
        <RecordPayment invoice={paidInto} today={today} onClose={() => setPayingFor(null)} />
      )}
    </>
  )
}

function UnpaidCard({
  invoice,
  today,
  onPay,
  onDismiss,
}: {
  invoice: Invoice
  today: Date
  onPay?: () => void
  onDismiss: () => void
}) {
  return (
    <li className="rcard">
      <div className="rtop">
        <Badge tone="due">{unpaidBadge(invoice, today)}</Badge>
        <Button variant="text" aria-label={`Dismiss ${invoice.number}`} onClick={onDismiss}>Dismiss</Button>
      </div>

      <h2 className="rname">{invoice.jobTitle}</h2>
      <p className="rmeta">
        <span className="mono">{invoice.number}</span> &middot; <b>{invoice.customerName ?? 'No customer'}</b>
      </p>

      <dl className="rbox">
        <div className="rline">
          <dt>Balance</dt>
          <dd className="due">{ringgit(invoice.balanceSen)}</dd>
        </div>
        <div className="rline">
          <dt>Invoice total</dt>
          <dd>{ringgit(invoice.grandTotalSen)}</dd>
        </div>
        <div className="rline">
          <dt>Due date</dt>
          <dd className="due">{formatCalendarDate(invoice.dueDate)}</dd>
        </div>
      </dl>

      <div className="ract">
        {invoice.customerPhone !== null && (
          <a className="sbtn" href={whatsAppWith(invoice.customerPhone, invoiceMessage(invoice.customerName, invoice.number, invoiceLink(invoice.publicToken)))} target="_blank" rel="noreferrer">
            <MessageCircle size={15} strokeWidth={2} aria-hidden="true" />
            WhatsApp reminder
          </a>
        )}
        {onPay !== undefined && <Button onClick={onPay}>Record payment</Button>}
      </div>
    </li>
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
  onOpen?: () => void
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
          <a className="sbtn" href={whatsAppWith(phone, order.publicToken === null ? greetingMessage(order.customerName) : quotationMessage(order.customerName, order.number, customerLink(order.publicToken)))} target="_blank" rel="noreferrer">
            <MessageCircle size={15} strokeWidth={2} aria-hidden="true" />
            WhatsApp
          </a>
        )}
        {onOpen !== undefined && <Button onClick={onOpen}>Open order</Button>}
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
  onOpen?: () => void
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
          <a className="sbtn" href={whatsAppWith(job.customerPhone, trackingMessage(job.customerName, job.number, trackingLink(job.publicToken)))} target="_blank" rel="noreferrer">
            <MessageCircle size={15} strokeWidth={2} aria-hidden="true" />
            WhatsApp
          </a>
        )}
        {onOpen !== undefined && <Button onClick={onOpen}>Open job</Button>}
      </div>
    </li>
  )
}
