import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import RemindersScreen from './RemindersScreen'
import { Frame } from '../components/layout/Frame'

/**
 * What needs chasing, laid out like canvas-F Cards.html.
 *
 * <p>The clock is handed in rather than read from the machine, so that late
 * means the same thing next year as it does today. A shared clock is shared
 * state.
 */
function show(today = new Date(2026, 10, 4)) {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <MemoryRouter>
        <RemindersScreen today={today} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function cardOf(title: HTMLElement): HTMLElement {
  return title.closest('li') as HTMLElement
}

describe('reminders', () => {
  it('shows a card for an order sent and not answered', async () => {
    show()

    const card = cardOf(await screen.findByText('Baju Sukan Tahunan'))

    // Wanted on 5 October 2026, so by 4 November it is 30 days late.
    expect(within(card).getByText('Late 30 days')).toBeInTheDocument()
    expect(within(card).getByText('Q-0001')).toBeInTheDocument()
    expect(within(card).getByText('Quote sent')).toBeInTheDocument()
    expect(within(card).getByText('5 Oct 2026')).toBeInTheDocument()
  })

  it('says a sent quote has expired once its valid-until day has passed', async () => {
    // The sample quote is valid until 15 November 2026.
    show(new Date(2026, 10, 23))

    const card = cardOf(await screen.findByText('Baju Sukan Tahunan'))

    expect(within(card).getByText('Quote expired')).toBeInTheDocument()
  })

  it('leaves a draft alone while its day is still ahead', async () => {
    show(new Date(2026, 8, 1))

    await screen.findByText('Baju Sukan Tahunan')

    // The sample draft has no date at all, so it is nobody's problem yet.
    expect(screen.queryByText('Baju sukan SK Losong')).not.toBeInTheDocument()
  })

  it('offers only the tabs that have data, with their counts', async () => {
    show()

    await screen.findByText('Baju Sukan Tahunan')

    expect(screen.getByRole('button', { name: 'All Reminders (1)' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quote Follow-ups (1)' })).toBeInTheDocument()
    // On 4 November no sample job is close to its due date yet.
    expect(screen.getByRole('button', { name: 'Job Deadlines (0)' })).toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Unpaid (0)' })).toBeInTheDocument()
  })

  it('finds a reminder by its number, its job or its customer', async () => {
    show()

    await screen.findByText('Baju Sukan Tahunan')

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search reminders' }), {
      target: { value: 'nothing like this' },
    })

    expect(screen.queryByText('Baju Sukan Tahunan')).not.toBeInTheDocument()
    expect(screen.getByText('No reminders match your search.')).toBeInTheDocument()
  })

  it('hides a card when it is dismissed, and brings it back', async () => {
    show()

    await screen.findByText('Baju Sukan Tahunan')

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss Q-0001' }))

    expect(screen.queryByText('Baju Sukan Tahunan')).not.toBeInTheDocument()
    expect(screen.getByText('All clear! Nothing to chase.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Show dismissed' }))

    expect(screen.getByText('Baju Sukan Tahunan')).toBeInTheDocument()
  })

  it('lowers the menu badge on Dismiss', async () => {
    const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const account = { id: 1, name: 'Muflih', username: 'muflih', role: 'admin', admin: true, grants: [] }
    render(
      <QueryClientProvider client={queries}>
        <MemoryRouter>
          <Frame account={account} onSignOut={() => {}}>
            <RemindersScreen today={new Date(2026, 10, 4)} />
          </Frame>
        </MemoryRouter>
      </QueryClientProvider>,
    )

    // The menu counts with the real today, so the sample jobs near their due
    // dates (3) and the invoices with money due by then (2) count as well as
    // the quote.
    expect(await screen.findByLabelText('6 to chase')).toHaveTextContent('6')

    fireEvent.click(await screen.findByRole('button', { name: 'Dismiss Q-0001' }))
    expect(screen.getByLabelText('5 to chase')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Show dismissed' }))
    expect(screen.getByLabelText('6 to chase')).toBeInTheDocument()
  })

  it('offers WhatsApp to the number on file, in the form WhatsApp wants', async () => {
    show()

    const link = await screen.findByRole('link', { name: /WhatsApp/ })

    // 0123456789 on file, which WhatsApp wants as 60123456789.
    expect(link.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/60123456789\?text=Salam/)
  })

  it('reminds about money due by tomorrow, with the balance the server worked out', async () => {
    // The sample invoices are due on their jobs' dates, counted from the real today.
    show(new Date())

    fireEvent.click(await screen.findByRole('button', { name: 'Unpaid (2)' }))

    const late = screen.getByText('INV-0001').closest('li') as HTMLElement
    expect(within(late).getByText('Unpaid 2 days late')).toBeInTheDocument()
    expect(within(late).getByText('RM 1,225.00')).toBeInTheDocument()
    expect(within(late).getByRole('link', { name: /WhatsApp reminder/ })).toBeInTheDocument()
    expect(screen.getByText('Payment due today')).toBeInTheDocument()
    // RM 1,225.00 and RM 1,890.00 still to collect.
    expect(screen.getByText('RM 3,115.00')).toBeInTheDocument()
    expect(screen.getByText('2 unpaid invoices')).toBeInTheDocument()
  })

  it('opens Record payment from an unpaid card', async () => {
    show(new Date())

    fireEvent.click(await screen.findByRole('button', { name: 'Unpaid (2)' }))
    const late = screen.getByText('INV-0001').closest('li') as HTMLElement
    fireEvent.click(within(late).getByRole('button', { name: 'Record payment' }))

    const popup = await screen.findByRole('dialog', { name: 'Record payment' })
    expect(within(popup).getByText('Deposit')).toBeInTheDocument()
    expect(within(popup).getByText('Full balance (RM 1,225.00)')).toHaveAttribute('aria-pressed', 'true')
  })

  it('has no em or en dash in its text', async () => {
    const { container } = show()

    await screen.findByText('Baju Sukan Tahunan')

    expect(container.textContent).not.toMatch(/[–—]/)
  })
})
