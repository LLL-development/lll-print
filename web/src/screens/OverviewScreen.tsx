import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { EmptyState } from '../components/ui/EmptyState'
import { PageHead } from '../components/ui/PageHead'
import { Segmented } from '../components/ui/Segmented'
import { Sheet } from '../components/ui/Sheet'
import type { Stat } from '../components/ui/StatCards'
import { StatCards } from '../components/ui/StatCards'
import { data } from '../lib/api/source'
import { shopDayPlus } from '../lib/deposit'
import { daysToDue, dueFlag, isLate, isOpen } from '../lib/jobs'
import type { Job } from '../lib/types'
import { mayOpen, me } from '../lib/access'
import '../styles/overview.css'

/**
 * The dashboard, laid out like canvas-F OverviewE.html (redone 24 Nov).
 *
 * <p>Production numbers only: no money is added up here. Today's production
 * lists the open jobs by due date, and those handed over today.
 */

type Period = 'day' | 'week' | 'month' | 'year'

const periods: { value: Period; label: string }[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
]

const inPeriod: Record<Period, string> = {
  day: 'Today',
  week: 'This week',
  month: 'This month',
  year: 'This year',
}

/** How many days back a period reaches, counting today as the first. */
const periodDays: Record<Period, number> = { day: 1, week: 7, month: 30, year: 365 }

function count(label: string, value: number, sub: string, late = false): Stat {
  return { label, value: String(value), sub, due: late && value > 0 }
}

const shortDay = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', timeZone: 'UTC' })

function short(isoDate: string): string {
  return shortDay.format(new Date(`${isoDate}T00:00:00Z`))
}

/** The shop's day of a moment, as "2026-11-23". */
function dayOf(iso: string): string {
  return shopDayPlus(new Date(iso), 0)
}


export default function OverviewScreen({ today = new Date() }: { today?: Date }) {
  const [period, setPeriod] = useState<Period>('week')

  // Staff without Reminders or Documents see production numbers only.
  const canReadQuotes = mayOpen(me(), 'reminders') || mayOpen(me(), 'documents')
  const orders = useQuery({ queryKey: ['orders'], queryFn: () => data.orders(), enabled: canReadQuotes })
  const jobs = useQuery({ queryKey: ['jobs'], queryFn: () => data.jobs() })

  const waitingOnCustomer = useMemo(
    () => (orders.data ?? []).filter(order => order.state === 'sent').length,
    [orders.data],
  )

  const all = useMemo(() => jobs.data ?? [], [jobs.data])
  const todayIso = shopDayPlus(today, 0)
  const since = shopDayPlus(today, 1 - periodDays[period])

  const overdueJobs = all.filter(job => isLate(job, today)).length
  const inProduction = all.filter(isOpen).length
  const completed = all.filter(job => job.handedOverAt !== null && dayOf(job.handedOverAt) >= since).length

  const agenda = useMemo(() => [
    ...all.filter(isOpen).sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    ...all.filter(job => job.handedOverAt !== null && dayOf(job.handedOverAt) === todayIso),
  ], [all, todayIso])
  const doneToday = agenda.filter(job => !isOpen(job)).length

  return (
    <>
      <PageHead
        title="Store Overview"
        what="How’s the shop doing?"
        actions={
          <Segmented label="The period to look at" choices={periods} chosen={period} onChoose={setPeriod} />
        }
      />

      <StatCards
        stats={[
          count('Overdue jobs', overdueJobs, 'Past the due date', true),
          // Staff who cannot read quotations see the three production cards (StaffDashboard.html).
          ...(canReadQuotes ? [count('Waiting on customer', waitingOnCustomer, 'Quotes sent, no answer')] : []),
          count('In production', inProduction, 'Jobs not finished'),
          count('Completed', completed, inPeriod[period]),
        ]}
      />

      <Sheet
        className="agenda"
        title="Today’s production"
        what={agenda.length === 0 ? undefined : `${doneToday} of ${agenda.length} stages done`}
        action={<Link className="lnk" to="/jobs">All print jobs</Link>}
      >
        {agenda.length === 0 ? (
          <EmptyState>Nothing scheduled today.</EmptyState>
        ) : (
          <ul className="rows">
            {agenda.map(job => <AgendaRow key={job.id} job={job} today={today} />)}
          </ul>
        )}
      </Sheet>
    </>
  )
}

function AgendaRow({ job, today }: { job: Job; today: Date }) {
  const done = !isOpen(job)
  const flag = dueFlag(job, today)
  const status = done
    ? <span className="mute">Done</span>
    : flag?.late === true
      ? <span className="late">{flag.word}</span>
      : <span>{daysToDue(job, today) === 0 ? 'Due today' : job.group === 'ready' ? job.stageNow : flag?.word ?? job.stageNow}</span>
  return (
    <li className={done ? 'row done-row' : 'row'}>
      <span className="q">{job.number}</span>
      <span className="what">
        <span className={done ? 'box done' : 'box'} aria-hidden="true" />
        <span className="name">{job.stageNow} &middot; {job.jobTitle}</span>
        <br />
        <span className="sub">{job.pieces} pcs &middot; {job.customerName ?? 'No customer'}</span>
      </span>
      {status}
      <span className="when mute">
        {done && job.handedOverAt !== null ? `Done ${short(dayOf(job.handedOverAt))}` : `Due ${short(job.dueDate)}`}
      </span>
    </li>
  )
}
