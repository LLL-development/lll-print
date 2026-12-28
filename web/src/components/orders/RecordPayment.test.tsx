import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { RecordPayment } from './RecordPayment'
import { sampleData } from '../../lib/api/demo'
import type { Invoice } from '../../lib/types'

/** INV-0001 on the sample data: RM 2,450.00, RM 1,225.00 paid, RM 1,225.00 due. */
async function show() {
  const invoice = await sampleData.invoice(1)
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queries}>
      <RecordPayment invoice={invoice} today={new Date('2026-11-23T01:00:00Z')} onClose={vi.fn()} />
    </QueryClientProvider>,
  )
}

const amountBox = () => screen.getByLabelText('Amount received')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('record payment', () => {
  it('shows what the invoice will show after a payment within the balance', async () => {
    await show()

    fireEvent.change(amountBox(), { target: { value: '225' } })

    expect(screen.getByText(/After this: balance/)).toHaveTextContent('After this: balance RM 1,000.00')
    expect(screen.getByRole('button', { name: 'Save payment' })).toBeEnabled()
  })

  it('says the amount is too much instead of showing Paid', async () => {
    await show()

    fireEvent.change(amountBox(), { target: { value: '5000' } })

    expect(screen.getByRole('alert')).toHaveTextContent('That is more than the balance due (RM 1,225.00).')
    expect(screen.queryByText(/After this/)).not.toBeInTheDocument()
    expect(screen.queryByText('Paid')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save payment' })).toBeDisabled()
  })

  it('asks for more than RM 0', async () => {
    await show()

    fireEvent.change(amountBox(), { target: { value: '0' } })

    expect(screen.getByRole('alert')).toHaveTextContent('Type more than RM 0.')
    expect(screen.getByRole('button', { name: 'Save payment' })).toBeDisabled()
  })

  it('sends one payment however fast Save payment is clicked', async () => {
    let answer: (paid: Invoice) => void = () => {}
    const recorded = vi.spyOn(sampleData, 'recordPayment')
      .mockImplementation((() => new Promise<Invoice>(resolve => { answer = resolve })) as () => Promise<Invoice>)
    await show()

    const save = screen.getByRole('button', { name: 'Save payment' })
    fireEvent.click(save)
    fireEvent.click(save)
    fireEvent.click(save)

    await waitFor(() => expect(save).toBeDisabled())
    expect(recorded).toHaveBeenCalledTimes(1)
    answer(await sampleData.invoice(1))
  })
})
