import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it } from 'vitest'

import InvoiceScreen from './InvoiceScreen'
import TrackOrderScreen from './TrackOrderScreen'

/**
 * The customer's invoice (canvas-F InvoiceView.html) and tracking page
 * (TrackOrder.html), on the sample links. No sign in.
 */
function show(page: ReactNode) {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={queries}>{page}</QueryClientProvider>)
}

describe('the customer invoice', () => {
  it('shows the stamp, the numbers, the deposit and the balance', async () => {
    show(<InvoiceScreen token="sample-invoice-inv0001" />)

    await screen.findByRole('heading', { name: 'Invoice' })
    expect(screen.getByText('Part paid')).toBeInTheDocument()
    expect(screen.getByText('INV-0001')).toBeInTheDocument()
    expect(screen.getByText('Q-0007')).toBeInTheDocument()
    expect(screen.getByText('Add Name')).toBeInTheDocument()

    const summary = screen.getByRole('group', { name: 'Price summary' })
    expect(within(summary).getByText('Paid 27 Oct (deposit)')).toBeInTheDocument()
    expect(within(summary).getByText('Balance due').nextSibling).toHaveTextContent('RM 1,225.00')
    // The shop charges no tax, and bank details wait for Settings.
    expect(screen.queryByText(/Tax/)).not.toBeInTheDocument()
    expect(screen.queryByText('Account no.')).not.toBeInTheDocument()
  })

  it('asks for the payment slip while money is still due', async () => {
    show(<InvoiceScreen token="sample-invoice-inv0001" />)

    expect(await screen.findByText('How to pay')).toBeInTheDocument()
    expect(screen.getByText('Send the payment slip to us on WhatsApp after you pay.')).toBeInTheDocument()
    expect(screen.queryByText('Paid in full. Thank you.')).not.toBeInTheDocument()
  })

  it('says paid in full instead of How to pay once the balance is RM 0.00', async () => {
    show(<InvoiceScreen token="sample-invoice-inv0004" />)

    expect(await screen.findByText('Paid in full. Thank you.')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Price summary' })).getByText('Balance due').nextSibling)
      .toHaveTextContent('RM 0.00')
    expect(screen.queryByText('How to pay')).not.toBeInTheDocument()
    expect(screen.queryByText(/payment slip/)).not.toBeInTheDocument()
  })

  it('opens nothing for a link that does not exist', async () => {
    show(<InvoiceScreen token="not-a-link" />)

    expect(await screen.findByRole('alert')).toHaveTextContent('This link does not open an invoice.')
  })

  it('has no em or en dash in its text', async () => {
    const { container } = show(<InvoiceScreen token="sample-invoice-inv0002" />)

    await screen.findByText('Unpaid')
    expect(container.textContent).not.toMatch(/[–—]/)
  })
})

describe('track order', () => {
  it('shows where the order is, and Delayed when it is late', async () => {
    show(<TrackOrderScreen token="sample-track-q0007" />)

    await screen.findByRole('heading', { name: 'JERSI HARI SUKAN SK BUKIT TUNGGAL' })
    expect(screen.getByText('Q-0007 · INV-0001')).toBeInTheDocument()
    expect(screen.getAllByText('Delayed').length).toBeGreaterThan(0)
    expect(screen.getByText('2 of 5 done')).toBeInTheDocument()
    expect(screen.getByText('In progress')).toBeInTheDocument()
    expect(screen.getByText('Sent out or ready for collection')).toBeInTheDocument()
    expect(screen.getByText('Deposit')).toBeInTheDocument()
  })

  it('never says Due soon, which is for the shop only', async () => {
    const { container } = show(<TrackOrderScreen token="sample-track-q0016" />)

    await screen.findByText('Where your order is')
    expect(container.textContent).not.toMatch(/Due soon|Due in/)
    expect(screen.queryByText('Delayed')).not.toBeInTheDocument()
  })

  it('opens nothing for a link that does not exist', async () => {
    show(<TrackOrderScreen token="not-a-link" />)

    expect(await screen.findByRole('alert')).toHaveTextContent('This link does not open an order.')
  })
})
