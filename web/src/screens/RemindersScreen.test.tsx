import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import RemindersScreen from './RemindersScreen'

/**
 * What needs chasing.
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

describe('reminders', () => {
  it('shows a card for an order sent and not answered', async () => {
    show()

    const card = await screen.findByText('Baju Sukan Tahunan')

    // The sample order is wanted on 5 October 2026, so by November it is past.
    expect(within(card.closest('li') as HTMLElement).getByText('Overdue')).toBeInTheDocument()
    expect(within(card.closest('li') as HTMLElement).getByText('Q-0001', { exact: false }))
      .toBeInTheDocument()
  })

  it('leaves a draft alone while its day is still ahead', async () => {
    show(new Date(2026, 8, 1))

    await screen.findByText('Baju Sukan Tahunan')

    // The sample draft has no date at all, so it is nobody's problem yet.
    expect(screen.queryByText('Baju sukan SK Losong')).not.toBeInTheDocument()
  })

  it('narrows with the chips', async () => {
    show()

    await screen.findByText('Baju Sukan Tahunan')

    fireEvent.click(screen.getByRole('button', { name: /Due soon/ }))
    expect(screen.queryByText('Baju Sukan Tahunan')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Overdue/ }))
    expect(screen.getByText('Baju Sukan Tahunan')).toBeInTheDocument()
  })

  it('hides a card when it is dismissed, and says the hiding is temporary', async () => {
    show()

    await screen.findByText('Baju Sukan Tahunan')

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))

    expect(screen.queryByText('Baju Sukan Tahunan')).not.toBeInTheDocument()
    expect(screen.getByText(/until the page is loaded again/)).toBeInTheDocument()
  })

  it('offers WhatsApp to the number on file, in the form WhatsApp wants', async () => {
    show()

    const link = await screen.findByRole('link', { name: /WhatsApp/ })

    // 0123456789 on file, which WhatsApp wants as 60123456789.
    expect(link).toHaveAttribute('href', 'https://wa.me/60123456789')
  })

  it('has no money on it, because no total is worked out in the browser', async () => {
    show()

    await screen.findByText('Baju Sukan Tahunan')

    expect(screen.queryByText(/RM/)).not.toBeInTheDocument()
  })
})
