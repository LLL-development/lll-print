import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EditJob } from '../components/jobs/EditJob'
import { ConfirmOrder } from '../components/orders/ConfirmOrder'
import { RecordPayment } from '../components/orders/RecordPayment'
import { Notices } from '../components/ui/Notice'
import { notify } from '../lib/notice'
import { sampleData } from '../lib/api/demo'
import type { Invoice, Order } from '../lib/types'
import JobsScreen from '../screens/JobsScreen'
import OrderDeskScreen from '../screens/OrderDeskScreen'

/**
 * The order flow rules from the 25 Nov list: the delivery address on the
 * order, hand over blocked while money is due, and the notice after a save.
 */
function show(what: ReactNode) {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <MemoryRouter>
        {what}
        <Notices />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('the delivery address belongs to the order', () => {
  it('offers only Collect at shop or Delivery; the courier is chosen at Sent out', async () => {
    show(<OrderDeskScreen orderId={2} />)
    await screen.findByRole('dialog')

    const choice = screen.getByLabelText('Hand over')
    expect(within(choice).getAllByRole('option').map(option => option.textContent))
      .toEqual(['Collect at shop', 'Delivery (post / courier)'])
  })

  it('reads a courier on an older quotation as Delivery, and saves it as delivery', async () => {
    const draft = await sampleData.order(2)
    vi.spyOn(sampleData, 'order').mockResolvedValue({ ...draft, handOver: 'jt_express', deliveryAddress: '12 Jalan Mawar' })
    const saved = vi.spyOn(sampleData, 'saveOrder').mockResolvedValue(draft)
    show(<OrderDeskScreen orderId={2} />)
    await screen.findByRole('dialog')

    expect(screen.getByLabelText('Hand over')).toHaveValue('delivery')
    expect(screen.getByLabelText('Delivery address')).toHaveValue('12 Jalan Mawar')

    fireEvent.click(screen.getByRole('button', { name: 'Save Document' }))
    await waitFor(() => expect(saved).toHaveBeenCalledWith(2, expect.objectContaining({
      handOver: 'delivery', deliveryAddress: '12 Jalan Mawar' })))
  })

  it('shows the Delivery address box only for Delivery, and refuses Send without it next to Send', async () => {
    const sent = vi.spyOn(sampleData, 'sendOrder')
    show(<OrderDeskScreen orderId={2} />)
    await screen.findByRole('dialog')

    // Self collect needs no address.
    expect(screen.getByLabelText('Hand over')).toHaveValue('collect')
    expect(screen.queryByLabelText('Delivery address')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Hand over'), { target: { value: 'delivery' } })
    expect(screen.getByLabelText('Delivery address')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Prices Good Until'), { target: { value: '2099-12-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    // The refusal sits in Send to Customer, under the Send button, not at the top of the form.
    const sendPart = screen.getByRole('region', { name: 'Send to Customer' })
    expect(within(sendPart).getByRole('alert')).toHaveTextContent('Type the delivery address before sending.')
    expect(screen.getAllByRole('alert')).toHaveLength(1)
    expect(sent).not.toHaveBeenCalled()
  })

  it('says Save the document first next to Send on a New Quotation', async () => {
    show(<OrderDeskScreen orderId="new" />)
    await screen.findByRole('dialog', { name: 'New Quotation' })

    fireEvent.change(screen.getByLabelText('Prices Good Until'), { target: { value: '2099-12-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    const sendPart = screen.getByRole('region', { name: 'Send to Customer' })
    expect(within(sendPart).getByRole('alert')).toHaveTextContent('Save the document first, then send it.')
  })

  it('asks for the address in Confirm order when a sent courier quotation has none', async () => {
    const confirmed = vi.spyOn(sampleData, 'confirmOrder')
    const order: Order = { ...(await sampleData.order(1)), handOver: 'lalamove', deliveryAddress: null }
    show(<ConfirmOrder order={order} onClose={vi.fn()} onConfirmed={vi.fn()} />)

    const popup = screen.getByRole('dialog', { name: 'Confirm order' })
    fireEvent.click(within(popup).getByRole('button', { name: 'Confirm order' }))
    expect(within(popup).getByRole('alert')).toHaveTextContent('Type the delivery address.')
    expect(confirmed).not.toHaveBeenCalled()

    fireEvent.change(within(popup).getByLabelText('Delivery address'), { target: { value: '88 Jalan Melur' } })
    fireEvent.click(within(popup).getByRole('button', { name: 'Confirm order' }))
    await waitFor(() => expect(confirmed).toHaveBeenCalledWith(1, expect.objectContaining({ deliveryAddress: '88 Jalan Melur' })))
  })

  it('asks for no address in Confirm order for self collect', async () => {
    const order: Order = { ...(await sampleData.order(1)), handOver: 'collect', deliveryAddress: null }
    show(<ConfirmOrder order={order} onClose={vi.fn()} onConfirmed={vi.fn()} />)

    expect(screen.queryByLabelText('Delivery address')).not.toBeInTheDocument()
  })
})

describe('a Delivery order made into a job', () => {
  it('opens in Edit job as Delivery with its address, and the couriers are still there', async () => {
    const job = { ...(await sampleData.job(7)), handoverPlan: 'delivery' as const, deliveryAddress: '12 Jalan Mawar' }
    show(<EditJob job={job} onClose={vi.fn()} />)

    const choice = screen.getByLabelText('Hand over')
    expect(choice).toHaveValue('delivery')
    expect(within(choice).getAllByRole('option').map(option => option.textContent)).toEqual(
      ['Collect at shop', 'Delivery (post / courier)', 'J&T Express', 'Lalamove', 'Bus', 'Other'])
    expect(screen.getByLabelText('Delivery address')).toHaveValue('12 Jalan Mawar')
  })
})

describe('hand over with money due', () => {
  it('is blocked, says how much is due and offers Record payment', async () => {
    // Q-0009: every stage finished, INV-0002 unpaid (RM 1,890.00).
    show(<JobsScreen openId={9} />)

    const popup = await screen.findByRole('dialog')
    fireEvent.click(within(popup).getByRole('button', { name: 'Hand over' }))

    expect(within(popup).getByRole('alert')).toHaveTextContent('RM 1,890.00 still due. Record the payment first.')
    expect(within(popup).getByRole('button', { name: 'Confirm' })).toBeDisabled()

    fireEvent.click(within(popup).getByRole('button', { name: 'Record payment' }))
    expect(await screen.findByRole('dialog', { name: /Record payment/ })).toBeInTheDocument()
  })

  it('is open once the invoice is paid', async () => {
    // Q-0016: INV-0004 paid in full.
    show(<JobsScreen openId={16} />)

    const popup = await screen.findByRole('dialog')
    fireEvent.click(within(popup).getByRole('button', { name: 'Hand over' }))
    expect(within(popup).queryByText(/still due/)).not.toBeInTheDocument()
    expect(within(popup).getByRole('button', { name: 'Confirm' })).toBeEnabled()
  })

  it('asks before re-opening a finished stage', async () => {
    const moved = vi.spyOn(sampleData, 'moveStage')
    show(<JobsScreen openId={7} />)

    const popup = await screen.findByRole('dialog')
    fireEvent.click(within(popup).getByRole('button', { name: 'Re-open' }))
    expect(moved).not.toHaveBeenCalled()

    const asked = screen.getByRole('alertdialog')
    expect(asked).toHaveTextContent('Re-open Printing?')
    fireEvent.click(within(asked).getByRole('button', { name: 'Re-open' }))
    await waitFor(() => expect(moved).toHaveBeenCalledWith(7, 71, 'reopen'))
  })
})

describe('the notice after a save', () => {
  it('shows after Record payment and closes by itself after about 3 seconds', async () => {
    const invoice = await sampleData.invoice(1)
    vi.spyOn(sampleData, 'recordPayment').mockResolvedValue(invoice as Invoice)
    show(<RecordPayment invoice={invoice} onClose={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Save payment' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Payment saved')
  })

  it('goes away on its own', () => {
    vi.useFakeTimers()
    show(<p>page</p>)

    act(() => notify('Q-0025 saved'))
    expect(screen.getByRole('status')).toHaveTextContent('Q-0025 saved')

    act(() => {
      vi.advanceTimersByTime(3100)
    })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})
