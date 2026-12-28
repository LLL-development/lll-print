import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import OverviewScreen from './OverviewScreen'

/**
 * The dashboard, laid out like canvas-F OverviewE.html.
 *
 * <p>The job numbers and Today's production come from the sample jobs, whose
 * dates are counted from the real today: Q-0007 is 2 days late, Q-0009 due
 * today, Q-0016 due tomorrow, and Q-0012 was collected today. It must not show
 * "not built yet" placeholders or sections the board does not have.
 */
function show() {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <MemoryRouter>
        <OverviewScreen />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('the dashboard', () => {
  it('holds the sections the board holds, and no others', async () => {
    show()

    await screen.findByText('Store Overview')

    for (const label of ['Overdue jobs', 'Waiting on customer', 'Unfinished jobs', 'Completed', 'Today’s production']) {
      expect(screen.getByText(label)).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: 'All print jobs' })).toHaveAttribute('href', '/jobs')

    for (const gone of ['Tasks', 'Orders started', 'Drafts']) {
      expect(screen.queryByText(gone)).not.toBeInTheDocument()
    }
    expect(screen.queryByText(/stock/i)).not.toBeInTheDocument()
  })

  it('counts the quotes waiting on a customer', async () => {
    show()

    // The sample holds one order sent and not answered. The count starts at
    // nought and fills when the orders arrive, so it is waited for.
    const pending = await screen.findByText('Waiting on customer')

    await waitFor(() => {
      expect(pending.closest('li')?.textContent).toContain('1')
    })
  })

  it('lists the open jobs by due date, then those handed over today', async () => {
    show()

    await screen.findByText('Q-0007')

    const numbers = screen.getAllByText(/^Q-00\d\d$/).map(cell => cell.textContent)
    expect(numbers).toEqual(['Q-0007', 'Q-0009', 'Q-0016', 'Q-0012'])
    expect(screen.getByText('Late 2 days')).toBeInTheDocument()
    // Titles exactly as stored, like Print Jobs.
    expect(screen.getByText('Sewing · JERSI HARI SUKAN SK BUKIT TUNGGAL')).toBeInTheDocument()
    expect(screen.getByText('1 of 4 stages done')).toBeInTheDocument()
    expect(screen.queryByText(/not built yet/)).not.toBeInTheDocument()
  })

  it('counts late jobs, open jobs and those completed', async () => {
    show()

    const overdue = await screen.findByText('Overdue jobs')
    await waitFor(() => {
      expect(overdue.closest('li')?.textContent).toContain('1')
    })
    expect(screen.getByText('Unfinished jobs').closest('li')?.textContent).toContain('3')
    expect(screen.getByText('Completed').closest('li')?.textContent).toContain('1')
  })

  it('has no money on it, because no total is worked out in the browser', async () => {
    show()

    await screen.findByText('Store Overview')

    expect(screen.queryByText(/RM/)).not.toBeInTheDocument()
  })

  it('has no em or en dash in its text', async () => {
    const { container } = show()

    await screen.findByText('Store Overview')

    expect(container.textContent).not.toMatch(/[–—]/)
  })

  it('offers the period to look at, with one chosen', async () => {
    show()

    await screen.findByText('Store Overview')

    const week = screen.getByRole('button', { name: 'Week' })
    expect(week).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'Month' }))

    expect(screen.getByRole('button', { name: 'Month' })).toHaveAttribute('aria-pressed', 'true')
    expect(week).toHaveAttribute('aria-pressed', 'false')
  })
})
