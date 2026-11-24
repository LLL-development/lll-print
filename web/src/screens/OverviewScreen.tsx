import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { EmptyState } from '../components/ui/EmptyState'
import { PageHead } from '../components/ui/PageHead'
import { Segmented } from '../components/ui/Segmented'
import { Sheet } from '../components/ui/Sheet'
import type { Stat } from '../components/ui/StatCards'
import { StatCards } from '../components/ui/StatCards'
import { data } from '../lib/api/source'

/**
 * The dashboard, laid out like canvas-F OverviewE.html (redone 24 Nov).
 *
 * <p>Only "Waiting on customer" has data today. The job numbers stay at 0,
 * and Today's production shows its header and one empty line, until
 * print jobs are built. No money is added up here.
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

function count(label: string, value: number, sub: string, late = false): Stat {
  return { label, value: String(value), sub, due: late && value > 0 }
}

export default function OverviewScreen() {
  const [period, setPeriod] = useState<Period>('week')

  const orders = useQuery({ queryKey: ['orders'], queryFn: () => data.orders() })

  const waitingOnCustomer = useMemo(
    () => (orders.data ?? []).filter(order => order.state === 'sent').length,
    [orders.data],
  )

  // Print jobs are not built yet; these fill in when they are.
  const overdueJobs = 0
  const inProduction = 0
  const completed = 0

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
          count('Waiting on customer', waitingOnCustomer, 'Quotes sent, no answer'),
          count('In production', inProduction, 'Jobs not finished'),
          count('Completed', completed, inPeriod[period]),
        ]}
      />

      {/* The board's "All print jobs" link joins when Print Jobs exists. */}
      <Sheet title="Today’s production">
        <EmptyState>Nothing scheduled today.</EmptyState>
      </Sheet>
    </>
  )
}
