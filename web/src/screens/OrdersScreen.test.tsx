import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import OrdersScreen from './OrdersScreen'

/**
 * The orders list.
 *
 * <p>Written after the list was rebuilt as a table, because until then this
 * screen had no tests at all and a whole rewrite of it broke nothing.
 */
function show() {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <MemoryRouter>
        <OrdersScreen />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('the orders list', () => {
  it('is one table, with a row for each order', async () => {
    show()

    await screen.findByText('Q-0001')

    expect(screen.getAllByRole('table')).toHaveLength(1)
    // The reference's own column order, slot for slot.
    expect(screen.getAllByRole('columnheader').map(cell => cell.textContent))
      .toEqual(['Number', 'Date', 'Customer', 'Job', 'Amount', 'Status'])

    const rows = screen.getAllByRole('row')
    // The heading row and the two sample orders.
    expect(rows).toHaveLength(3)

    const sent = within(rows[1])
    expect(sent.getByText('Q-0001')).toBeInTheDocument()
    expect(sent.getByText('Baju Sukan Tahunan')).toBeInTheDocument()
    expect(sent.getByText('Kelab Sukan Seri Indah')).toBeInTheDocument()
    expect(sent.getByText('RM 1,734.00')).toBeInTheDocument()
    expect(sent.getByText('Pending')).toBeInTheDocument()
  })

  it('says where an order has got to in the words a document system uses', async () => {
    show()

    await screen.findByText('Q-0001')

    // Only inside the table, because the narrowing box offers the same words
    // as its options.
    const rows = within(screen.getByRole('table'))

    // "Being typed" and "Sent to customer" were this project's own invention
    // and the user did not recognise them. A draft is a draft, and a quotation
    // waiting on the customer is pending.
    expect(rows.getByText('Draft')).toBeInTheDocument()
    expect(rows.getByText('Pending')).toBeInTheDocument()
    expect(screen.queryByText('Being typed')).not.toBeInTheDocument()
    expect(screen.queryByText('Sent to customer')).not.toBeInTheDocument()
  })

  it('narrows to one status, and says so when nothing is left', async () => {
    show()

    await screen.findByText('Q-0001')

    fireEvent.change(screen.getByRole('combobox', { name: 'Show only one status' }), {
      target: { value: 'draft' },
    })

    expect(screen.queryByText('Q-0001')).not.toBeInTheDocument()
    expect(screen.getByText('Q-0002')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('combobox', { name: 'Show only one status' }), {
      target: { value: 'cancelled' },
    })

    expect(screen.getByText(/Nothing matches/)).toBeInTheDocument()
  })

  it('finds an order by its number, its job or its customer', async () => {
    show()

    await screen.findByText('Q-0001')

    const box = screen.getByRole('searchbox', { name: 'Find an order' })

    fireEvent.change(box, { target: { value: 'losong' } })
    expect(screen.getByText('Q-0002')).toBeInTheDocument()
    expect(screen.queryByText('Q-0001')).not.toBeInTheDocument()

    fireEvent.change(box, { target: { value: 'Q-0001' } })
    expect(screen.getByText('Q-0001')).toBeInTheDocument()
    expect(screen.queryByText('Q-0002')).not.toBeInTheDocument()
  })

  it('gives a keyboard the number itself to open the order with', async () => {
    show()

    await screen.findByText('Q-0001')

    // The whole row answers a click, which a keyboard cannot reach, so the
    // number is a real button rather than only text.
    expect(screen.getByRole('button', { name: 'Q-0001' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Q-0002' })).toBeInTheDocument()
  })

  it('does not stop to ask what the order is called', async () => {
    show()

    await screen.findByText('Q-0001')

    // The reference opens the form straight away and the job title is a field
    // inside it. Asking for a name first, on the list, was this project's own
    // invention.
    fireEvent.click(screen.getByRole('button', { name: /Start an order/ }))

    expect(screen.queryByLabelText('What is the order called?')).not.toBeInTheDocument()
    expect(screen.queryByText('What is the order called?')).not.toBeInTheDocument()
  })
})
