import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { CustomerForm } from './CustomerForm'
import { sampleData } from '../../lib/api/demo'
import { RefusedByTheServer } from '../../lib/api/server'
import type { Customer } from '../../lib/types'

function show() {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queries}>
      <CustomerForm onClose={vi.fn()} />
    </QueryClientProvider>,
  )
}

const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const saveCustomer = () => screen.getByRole('button', { name: 'Save Customer' })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('add new customer', () => {
  it('shows an error as plain text under the box, and clears it once the box is fixed', () => {
    show()

    fireEvent.click(saveCustomer())
    const phoneError = screen.getByText('Type a phone number or an email address.')
    expect(phoneError).toHaveClass('ferr')

    type(/Phone Number/, '019 000 0000')
    expect(screen.queryByText('Type a phone number or an email address.')).not.toBeInTheDocument()
    // The name is still empty, so its error stays.
    expect(screen.getByText('Type the customer’s name.')).toBeInTheDocument()
  })

  it('has no Address box: the delivery address belongs to the order', () => {
    show()

    expect(screen.queryByLabelText(/^Address/)).not.toBeInTheDocument()
    expect(screen.getByText('Internal Notes')).toHaveTextContent('(optional)')
  })

  it('says beside each box what is wrong, and sends nothing', () => {
    const added = vi.spyOn(sampleData, 'addCustomer')
    show()

    type(/Phone Number/, '12ab')
    type(/Email Address/, 'not-an-email')
    fireEvent.click(saveCustomer())

    expect(screen.getByLabelText('Customer Name')).toHaveAccessibleDescription('Type the customer’s name.')
    expect(screen.getByLabelText(/Phone Number/)).toHaveAccessibleDescription('Type a phone number, e.g. 012 345 6789.')
    expect(screen.getByLabelText(/Email Address/)).toHaveAccessibleDescription('Type an email like name@example.com.')
    expect(screen.queryByText('Some of what was sent cannot be used.')).not.toBeInTheDocument()
    expect(added).not.toHaveBeenCalled()
  })

  it('asks for a phone or an email when both are empty', () => {
    show()

    type(/Customer Name/, 'Pn. Aminah')
    fireEvent.click(saveCustomer())

    expect(screen.getByLabelText(/Phone Number/))
      .toHaveAccessibleDescription('Type a phone number or an email address.')
  })

  it('shows a field the server names beside that field', async () => {
    vi.spyOn(sampleData, 'addCustomer').mockRejectedValue(new RefusedByTheServer({
      refusal: 'invalid',
      message: 'Some of what was sent cannot be used.',
      fields: { name: 'Type the customer’s name.' },
    }))
    show()

    type(/Customer Name/, 'Pn. Aminah')
    type(/Phone Number/, '012-345 6789')
    fireEvent.click(saveCustomer())

    await waitFor(() => expect(screen.getByLabelText('Customer Name'))
      .toHaveAccessibleDescription('Type the customer’s name.'))
    expect(screen.queryByText('Some of what was sent cannot be used.')).not.toBeInTheDocument()
  })

  it('adds one customer however fast Save Customer is clicked', async () => {
    let answer: (added: Customer) => void = () => {}
    const added = vi.spyOn(sampleData, 'addCustomer')
      .mockImplementation((() => new Promise<Customer>(resolve => { answer = resolve })) as () => Promise<Customer>)
    show()

    type(/Customer Name/, 'Pn. Aminah')
    type(/Phone Number/, '+60 12-345 6789')
    fireEvent.click(saveCustomer())
    fireEvent.click(saveCustomer())
    fireEvent.click(saveCustomer())

    await waitFor(() => expect(saveCustomer()).toBeDisabled())
    expect(added).toHaveBeenCalledTimes(1)
    answer({ id: 9, name: 'Pn. Aminah', phone: '+60 12-345 6789', email: null, address: null, quotations: 0 } as Customer)
  })
})
