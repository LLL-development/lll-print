import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import OrderDeskScreen from './OrderDeskScreen'

/**
 * New Quotation, laid out like canvas-F NewQuoteRef.html, on the sample data:
 * Q-0002 is a draft, Q-0001 has been sent.
 */
function show(orderId: number) {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <MemoryRouter>
        <OrderDeskScreen orderId={orderId} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('new quotation', () => {
  it('follows the board for a draft', async () => {
    show(2)

    expect(await screen.findByRole('dialog', { name: 'New Quotation' })).toBeInTheDocument()
    expect(screen.getByText('Create a custom quotation')).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map(heading => heading.textContent)).toEqual([
      'General Details',
      'Item Breakdown',
      'Pricing & Schedule',
      'Price Breakdown',
      'The total',
      'Send to Customer',
      'Terms & Conditions',
    ])
    expect(screen.getByLabelText('Base Unit Price (RM)')).toBeInTheDocument()
    expect(screen.getByText('No items added yet')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save Document' })).toBeInTheDocument()
  })

  it('hides what the server cannot keep yet', async () => {
    show(2)

    await screen.findByRole('dialog', { name: 'New Quotation' })

    for (const hidden of [/Discount/, /Tax Rate/, /Deposit/, /Cutting Pattern/, /New Customer/, /Additional Items/]) {
      expect(screen.queryByText(hidden)).not.toBeInTheDocument()
    }
  })

  it('locks a sent quotation and keeps its link', async () => {
    show(1)

    expect(await screen.findByRole('dialog', { name: 'Q-0001' })).toBeInTheDocument()
    expect(screen.getByText(/This quotation has been sent/)).toBeInTheDocument()
    expect(screen.getByLabelText('Job Title / Description')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save Document' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add item' })).not.toBeInTheDocument()
    expect(screen.getByLabelText("The customer's link")).toBeInTheDocument()
    // Twenty size entries, one row each, under one heading row.
    expect(screen.getAllByRole('row').filter(one => one.className.includes('irow'))).toHaveLength(21)
  })
})
