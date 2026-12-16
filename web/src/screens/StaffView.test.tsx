import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'

import { AccessDenied } from '../components/layout/AccessDenied'
import JobsScreen from './JobsScreen'
import OverviewScreen from './OverviewScreen'
import RemindersScreen from './RemindersScreen'

/**
 * The shop as Hakim sees it: the board's Staff preset, Reminders (view) and
 * Print Jobs (view, edit), no prices (canvas-F StaffJobs.html, AccessDenied.html).
 */
beforeEach(() => {
  window.localStorage.setItem('lll-print.desk.account', JSON.stringify({
    id: 3, name: 'Hakim', username: 'hakim', role: 'staff', admin: false, grants: [],
    permissions: ['reminders:view', 'print_jobs:view', 'print_jobs:edit'], canSeePrices: false, preset: 'staff',
  }))
})

function show(screenToShow: ReactNode) {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <MemoryRouter>{screenToShow}</MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('the staff view', () => {
  it('shows no money on Reminders', async () => {
    show(<RemindersScreen />)
    await screen.findByText('Total Alerts')

    expect(screen.queryByText('Outstanding')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Unpaid/ })).not.toBeInTheDocument()
  })

  it('starts Print Jobs on My jobs and hides Cancel job without Delete', async () => {
    show(<JobsScreen />)

    expect(await screen.findByRole('button', { name: /My jobs/ })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: /All jobs/ }))
    await screen.findByText('Q-0007')
    const row = screen.getAllByRole('listitem')
      .find(item => item.classList.contains('job') && (item.textContent ?? '').includes('Q-0007')) as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: 'More actions' }))
    expect(screen.queryByRole('menuitem', { name: 'Cancel job' })).not.toBeInTheDocument()
    expect(within(row).getByRole('button', { name: 'Edit job' })).toBeInTheDocument()
  })

  it('shows production numbers only on the Dashboard, even with Reminders', async () => {
    show(<OverviewScreen />)
    await screen.findByText('Store Overview')

    for (const label of ['Overdue jobs', 'Unfinished jobs', 'Completed']) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
    expect(screen.queryByText('Waiting on customer')).not.toBeInTheDocument()
  })

  it('counts only their own jobs on My jobs, and says none are given to them yet', async () => {
    show(<JobsScreen />)
    expect(await screen.findByRole('button', { name: /My jobs/ })).toHaveAttribute('aria-pressed', 'true')

    // Hakim has no stage given to him on the sample jobs.
    expect(await screen.findByText('No jobs assigned to you yet.')).toBeInTheDocument()
    expect(screen.getByText('0 pcs to make')).toBeInTheDocument()
    const value = (label: string) => [...document.querySelectorAll('.stat')]
      .find(card => card.querySelector('.slab')?.textContent === label)?.querySelector('.sval')?.textContent
    expect(value('On track')).toBe('0')
  })

  it('keeps All jobs when a job opens, and opens a job not given to them', async () => {
    const first = show(<JobsScreen />)
    fireEvent.click(await screen.findByRole('button', { name: /All jobs/ }))
    first.unmount()

    // Opening a job changes the address, which makes the screen anew.
    show(<JobsScreen openId={9} />)
    expect(await screen.findByRole('button', { name: /All jobs/ })).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByRole('dialog')).toHaveTextContent('BAJU KORPORAT ALAM JAYA')
  })

  it('opens a linked job even from My jobs', async () => {
    show(<JobsScreen openId={7} />)
    expect(await screen.findByRole('button', { name: /My jobs/ })).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByRole('dialog')).toHaveTextContent('JERSI HARI SUKAN SK BUKIT TUNGGAL')
  })

  it('hides Open order on a quote follow-up without Documents', async () => {
    show(<RemindersScreen />)
    await screen.findByText('Total Alerts')

    expect(screen.queryByRole('button', { name: 'Open order' })).not.toBeInTheDocument()
  })

  it('says a blocked page is not theirs to open', () => {
    show(<AccessDenied page="documents" />)

    expect(screen.getByRole('heading', { name: 'You can’t open this page' })).toBeInTheDocument()
    expect(screen.getByText(/does not have access to Documents/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to Print Jobs' })).toBeInTheDocument()
  })
})
