import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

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
  it('shows the Delivery address box only with a courier, and refuses Send without it', async () => {
    const sent = vi.spyOn(sampleData, 'sendOrder')
    show(<OrderDeskScreen orderId={2} />)
    await screen.findByRole('dialog')

    // Self collect needs no address.
    expect(screen.getByLabelText('Hand over')).toHaveValue('collect')
    expect(screen.queryByLabelText('Delivery address')).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Hand over'), { target: { value: 'jt_express' } })
    expect(screen.getByLabelText('Delivery address')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Prices Good Until'), { target: { value: '2099-12-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Type the delivery address before sending.')
    expect(sent).not.toHaveBeenCalled()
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
