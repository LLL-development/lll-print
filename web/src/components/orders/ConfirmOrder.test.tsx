import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ConfirmOrder } from './ConfirmOrder'
import { sampleData } from '../../lib/api/demo'
import type { Order } from '../../lib/types'

/**
 * Confirm order, laid out like canvas-F ConfirmOrder.html. The sample quote
 * Q-0001 totals RM 1,734.00, so 50% is RM 867.00. Today is 23 Nov 2026.
 */
async function show(onClose = vi.fn(), changed: Partial<Order> = {}) {
  const order = { ...(await sampleData.order(1)), ...changed }
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queries}>
      <ConfirmOrder
        order={order}
        today={new Date('2026-11-23T01:00:00Z')}
        onClose={onClose}
        onConfirmed={vi.fn()}
      />
    </QueryClientProvider>,
  )
  return onClose
}

const depositBox = () => screen.getByLabelText(/Deposit received/)

describe('confirm order', () => {
  it('shows the quotation it confirms, in the board\'s order', async () => {
    await show()

    const summary = screen.getByRole('dialog', { name: 'Confirm order' }).querySelector('dl') as HTMLElement
    expect([...summary.querySelectorAll('dt')].map(term => term.textContent))
      .toEqual(['Customer', 'Job', 'Service & quantity', 'Quotation total'])
    expect(within(summary).getByText('Kelab Sukan Seri Indah')).toBeInTheDocument()
    expect(within(summary).getByText('Baju Sukan Tahunan')).toBeInTheDocument()
    expect(within(summary).getByText('Sublimation · 55 pcs')).toBeInTheDocument()
    expect(within(summary).getByText('RM 1,734.00')).toBeInTheDocument()
    expect(screen.getByText('Q-0001')).toBeInTheDocument()
  })

  it('starts at a 50% deposit and a due date a week away', async () => {
    await show()

    expect(depositBox()).toHaveValue('867.00')
    expect(screen.getByText('Balance RM 867.00')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '50% (RM 867.00)' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Due date')).toHaveValue('2026-11-30')
    expect(screen.getByLabelText('Payment method')).toHaveValue('bank_transfer')
  })

  it('takes the due date from the quotation when it has one', async () => {
    await show(vi.fn(), { dateWanted: '2026-12-12' })

    expect(screen.getByLabelText('Due date')).toHaveValue('2026-12-12')
  })

  it('falls back to a week away when the quotation due date has passed', async () => {
    await show(vi.fn(), { dateWanted: '2026-11-01' })

    expect(screen.getByLabelText('Due date')).toHaveValue('2026-11-30')
  })

  it('says a deposit above the total is too much instead of showing a balance', async () => {
    await show()

    fireEvent.change(depositBox(), { target: { value: '2000' } })

    expect(screen.getByRole('alert')).toHaveTextContent('That is more than the quotation total (RM 1,734.00).')
    expect(screen.queryByText(/^Balance/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirm order' })).toBeDisabled()
  })

  it('fills the deposit from the quick buttons and keeps the balance in step', async () => {
    await show()

    fireEvent.click(screen.getByRole('button', { name: 'Full payment' }))
    expect(depositBox()).toHaveValue('1734.00')
    expect(screen.getByText('Balance RM 0.00')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'RM 0 (pay later)' }))
    expect(depositBox()).toHaveValue('0.00')
    expect(screen.getByText('Balance RM 1,734.00')).toBeInTheDocument()

    fireEvent.change(depositBox(), { target: { value: '500' } })
    expect(screen.getByText('Balance RM 1,234.00')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Full payment' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('offers the three payment methods', async () => {
    await show()

    expect(within(screen.getByLabelText('Payment method')).getAllByRole('option').map(option => option.textContent))
      .toEqual(['Bank transfer', 'DuitNow', 'Cash'])
  })

  it('says plainly that the sample site cannot confirm', async () => {
    await show()

    fireEvent.click(screen.getByRole('button', { name: 'Confirm order' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/sample site/)
  })

  it('closes on Cancel and on Escape', async () => {
    const onClose = await show()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('has no em or en dash in its text', async () => {
    await show()

    expect(screen.getByRole('dialog').textContent).not.toMatch(/[–—]/)
  })
})
