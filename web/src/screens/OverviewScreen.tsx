import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileText,
  LayoutDashboard,
  Plus,
  Printer,
} from 'lucide-react'

import { Counter, Counters, PageHead } from '../components/layout/Frame'
import { data } from '../lib/api/source'

/**
 * The first screen of the morning, built to the shape of the reference's own
 * first screen rather than to anything invented here.
 *
 * <p>It holds what theirs holds, less the parts that watch things this shop
 * does not do. Theirs opens with two wide cards, one forecasting stock and one
 * sequencing print runs; both are left out, because a card that can never fill
 * is worse than no card. What is left is the shape underneath: a heading with
 * a period, a row of four numbers, today's work, the tasks, and a chart. The
 * words are this shop's own; the shape is theirs.
 *
 * <p>Most of it cannot be filled yet, because printing and jobs are later
 * modules. That is not a reason to leave the sections out: the frontend
 * is being designed first, and every one of these sections is empty in the
 * reference's own capture too. Each says plainly that it has nothing to show,
 * and fills itself when the module behind it is built.
 *
 * <p>No money is added up here. A total is the server's answer.
 */

type Period = 'day' | 'week' | 'month' | 'year'

const periods: { key: Period; label: string }[] = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
]

export default function OverviewScreen() {
  const [period, setPeriod] = useState<Period>('week')

  const orders = useQuery({ queryKey: ['orders'], queryFn: () => data.orders() })

  /** The two numbers on this page the shop can actually answer today. */
  const drafts = useMemo(
    () => (orders.data ?? []).filter(order => order.state === 'draft').length,
    [orders.data],
  )

  const pending = useMemo(
    () => (orders.data ?? []).filter(order => order.state === 'sent').length,
    [orders.data],
  )

  return (
    <>
      <PageHead
        icon={LayoutDashboard}
        title="Overview"
        what="How the shop is doing."
        actions={
          <div className="period" role="group" aria-label="The period to look at">
            {periods.map(({ key, label }) => (
              <button
                key={key}
                type="button"
                className={key === period ? 'period-pick period-chosen' : 'period-pick'}
                aria-pressed={key === period}
                onClick={() => setPeriod(key)}
              >
                {label}
              </button>
            ))}
          </div>
        }
      />

      <Counters>
        <Counter figure={String(drafts)} what="Drafts" ink="draft" icon={FileText} />
        <Counter figure={String(pending)} what="Pending" ink="sent" icon={Clock} />
        <Counter figure="0" what="Printing" ink="late" icon={Printer} />
        <Counter figure="0" what="Finished" ink="agreed" icon={CheckCircle2} />
      </Counters>

      <section className="card">
        <header className="card-head">
          <h2>Today&rsquo;s work</h2>
          <p className="quiet">Nothing is planned for today.</p>
        </header>
        <Empty icon={ClipboardList} say="Production is not built yet." />
      </section>

      <section className="card">
        <header className="card-head card-head-acts">
          <div>
            <h2>Tasks</h2>
            <p className="quiet">Yours, and the rest of the shop&rsquo;s.</p>
          </div>
          <button type="button" className="plain" disabled>
            <Plus size={16} />
            New task
          </button>
        </header>
        <div className="halves">
          <div>
            <h3 className="small-head">Yours</h3>
            <Empty icon={ClipboardList} say="Nothing is yours to do." />
          </div>
          <div>
            <h3 className="small-head">The shop&rsquo;s</h3>
            <Empty icon={ClipboardList} say="Nothing is waiting on anybody else." />
          </div>
        </div>
      </section>

      <section className="card">
        <header className="card-head">
          <h2>Orders started</h2>
          <p className="quiet">In the period chosen.</p>
        </header>
        <Empty icon={BarChart3} say="The day an order was started is not kept yet." />
      </section>
    </>
  )
}

function Empty({
  icon: Icon,
  say,
}: {
  icon: React.ComponentType<{ size?: number }>
  say: string
}) {
  return (
    <p className="nothing-inline">
      <Icon size={20} />
      {say}
    </p>
  )
}
