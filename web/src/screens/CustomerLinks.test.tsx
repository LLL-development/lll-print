import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { data } from '../lib/api/source'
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

afterEach(() => {
  vi.restoreAllMocks()
})

describe('the customer invoice', () => {
  it('says Job cancelled beside the payment stamp, and keeps the amounts', async () => {
    const sample = await data.customerInvoice('sample-invoice-inv0001')
    vi.spyOn(data, 'customerInvoice').mockResolvedValue({ ...sample, jobCancelled: true })
    show(<InvoiceScreen token="sample-invoice-inv0001" />)

    await screen.findByRole('heading', { name: 'Invoice' })
    expect(screen.getByText('Job cancelled')).toBeInTheDocument()
    expect(screen.getByText('Part paid')).toBeInTheDocument()
    const summary = screen.getByRole('group', { name: 'Price summary' })
    expect(within(summary).getByText('Balance due').nextSibling).toHaveTextContent('RM 1,225.00')
  })

  it('has no Job cancelled while the job is open', async () => {
    show(<InvoiceScreen token="sample-invoice-inv0001" />)

    await screen.findByRole('heading', { name: 'Invoice' })
    expect(screen.queryByText('Job cancelled')).not.toBeInTheDocument()
  })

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
    expect(screen.queryByText(/This order was cancelled/)).not.toBeInTheDocument()
  })

  it('says the order was cancelled instead of paid in full when the job is cancelled', async () => {
    const sample = await data.customerInvoice('sample-invoice-inv0004')
    vi.spyOn(data, 'customerInvoice').mockResolvedValue({ ...sample, jobCancelled: true })
    show(<InvoiceScreen token="sample-invoice-inv0004" />)

    expect(await screen.findByText('This order was cancelled. Contact us on WhatsApp if you have questions.'))
      .toBeInTheDocument()
    expect(screen.queryByText('Paid in full. Thank you.')).not.toBeInTheDocument()
    expect(screen.queryByText('How to pay')).not.toBeInTheDocument()
    // The stamps, the payments and the amounts stay as they are.
    expect(screen.getByText('Job cancelled')).toBeInTheDocument()
    expect(screen.getByText('Paid')).toBeInTheDocument()
    const summary = screen.getByRole('group', { name: 'Price summary' })
    expect(within(summary).getByText('Balance due').nextSibling).toHaveTextContent('RM 0.00')
  })

  it('says the order was cancelled in place of How to pay when a cancelled job still has a balance', async () => {
    const sample = await data.customerInvoice('sample-invoice-inv0001')
    const shop = { ...sample.quotation.shop, bankName: 'Maybank', bankAccountName: 'LLL Print', bankAccountNumber: '5123 4567 8901' }
    vi.spyOn(data, 'customerInvoice')
      .mockResolvedValue({ ...sample, jobCancelled: true, quotation: { ...sample.quotation, shop } })
    show(<InvoiceScreen token="sample-invoice-inv0001" />)

    expect(await screen.findByText('This order was cancelled. Contact us on WhatsApp if you have questions.'))
      .toBeInTheDocument()
    expect(screen.queryByText('How to pay')).not.toBeInTheDocument()
    expect(screen.queryByText('Maybank')).not.toBeInTheDocument()
    expect(screen.queryByText('Account no.')).not.toBeInTheDocument()
    expect(screen.queryByText(/payment slip/)).not.toBeInTheDocument()
    expect(screen.queryByText('Paid in full. Thank you.')).not.toBeInTheDocument()
    // The stamps, the payments and the balance stay as they are.
    expect(screen.getByText('Job cancelled')).toBeInTheDocument()
    expect(screen.getByText('Part paid')).toBeInTheDocument()
    const summary = screen.getByRole('group', { name: 'Price summary' })
    expect(within(summary).getByText('Paid 27 Oct (deposit)')).toBeInTheDocument()
    expect(within(summary).getByText('Balance due').nextSibling).toHaveTextContent('RM 1,225.00')
  })

  it('keeps How to pay, the bank and the slip line for an open job with a balance', async () => {
    const sample = await data.customerInvoice('sample-invoice-inv0001')
    const shop = { ...sample.quotation.shop, bankName: 'Maybank', bankAccountName: 'LLL Print', bankAccountNumber: '5123 4567 8901' }
    vi.spyOn(data, 'customerInvoice')
      .mockResolvedValue({ ...sample, jobCancelled: false, quotation: { ...sample.quotation, shop } })
    show(<InvoiceScreen token="sample-invoice-inv0001" />)

    expect(await screen.findByText('How to pay')).toBeInTheDocument()
    expect(screen.getByText('Maybank')).toBeInTheDocument()
    expect(screen.getByText('Send the payment slip to us on WhatsApp after you pay.')).toBeInTheDocument()
    expect(screen.queryByText(/This order was cancelled/)).not.toBeInTheDocument()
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
  it('says the order was cancelled in place of the steps, and keeps the payment box', async () => {
    const sample = await data.tracking('sample-track-q0007')
    vi.spyOn(data, 'tracking').mockResolvedValue({ ...sample, cancelled: true, stageNow: 'Cancelled', delayed: false })
    show(<TrackOrderScreen token="sample-track-q0007" />)

    expect(await screen.findByText('This order was cancelled. Contact us on WhatsApp if you have questions.'))
      .toBeInTheDocument()
    expect(document.querySelector('ol.steps')).toBeNull()
    expect(screen.queryByText(/of \d+ done/)).not.toBeInTheDocument()
    expect(screen.getByText('Payment')).toBeInTheDocument()
    expect(screen.getByText('Order total')).toBeInTheDocument()
    // A cancelled order is not asked to pay its balance before it goes out.
    expect(screen.queryByText(/Please pay the balance/)).not.toBeInTheDocument()
  })

  it('keeps the steps for an order that is not cancelled', async () => {
    show(<TrackOrderScreen token="sample-track-q0007" />)

    await screen.findByText('Where your order is')
    expect(document.querySelector('ol.steps')).not.toBeNull()
    expect(screen.queryByText(/This order was cancelled/)).not.toBeInTheDocument()
  })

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
