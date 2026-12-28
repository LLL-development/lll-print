import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import CustomersScreen from './CustomersScreen'

/** Customers and Customer history, laid out like canvas-F Contacts.html and CustomerHistory.html. */
function show() {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <MemoryRouter>
        <CustomersScreen />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('customers', () => {
  it('lists each customer with how many quotations and the newest one', async () => {
    show()

    await screen.findByText('Pn. Aminah')

    expect(screen.getAllByRole('columnheader').map(cell => cell.textContent))
      .toEqual(['Name', 'Phone', 'Email', 'Quotations', 'Latest', 'Actions'])
    const row = screen.getByText('Pn. Aminah').closest('tr') as HTMLElement
    expect(within(row).getByText('Q-0007')).toBeInTheDocument()
    expect(within(row).getByText('JERSI HARI SUKAN SK BUKIT TUNGGAL')).toBeInTheDocument()
    // A ready greeting in Malay and English: there is no document to link yet.
    const chat = within(row).getByRole('link', { name: 'Send via WhatsApp' })
    expect(chat).toHaveAttribute('title', 'Send via WhatsApp')
    expect(chat.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/601123450098\?text=Salam%20Pn\.%20Aminah/)
    // Edit is its own pencil, not a one-item menu.
    expect(within(row).getByRole('button', { name: 'Edit customer' })).toHaveAttribute('title', 'Edit customer')
    expect(within(row).queryByRole('button', { name: /More actions/ })).not.toBeInTheDocument()
  })

  it('searches by name, phone or email', async () => {
    show()
    await screen.findByText('Pn. Aminah')

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search customers' }), { target: { value: 'alamjaya' } })

    expect(screen.getByText('En. Faizal')).toBeInTheDocument()
    expect(screen.queryByText('Pn. Aminah')).not.toBeInTheDocument()
  })

  it('opens the history with the server totals, and Record payment while money is due', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Pn. Aminah' }))

    const history = await screen.findByRole('dialog', { name: 'Pn. Aminah' })
    await within(history).findByText('Total invoiced')
    expect(within(history).getByText('RM 2,450.00', { selector: 'b' })).toBeInTheDocument()
    expect(within(history).getByText('RM 1,225.00', { selector: 'b' })).toBeInTheDocument()
    expect(within(history).getByRole('button', { name: 'Record payment' })).toBeInTheDocument()
    expect(within(history).getByRole('button', { name: 'All (3)' })).toBeInTheDocument()

    fireEvent.click(within(history).getByRole('button', { name: 'Payments (1)' }))
    expect(within(history).getByText('Deposit received')).toBeInTheDocument()
  })

  it('opens Add New Customer', async () => {
    show()
    fireEvent.click(await screen.findByRole('button', { name: 'Add Customer' }))

    const form = screen.getByRole('dialog', { name: 'Add New Customer' })
    expect(within(form).getByLabelText('Customer Name')).toBeInTheDocument()
    expect(within(form).getByRole('button', { name: 'Save Customer' })).toBeInTheDocument()
  })
})
