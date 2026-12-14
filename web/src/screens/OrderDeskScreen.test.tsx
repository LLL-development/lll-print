import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import OrderDeskScreen from './OrderDeskScreen'
import { sampleData } from '../lib/api/demo'
import type { Order, TypedOrder } from '../lib/types'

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

    // Continue Quote on a draft names it, rather than calling it new.
    expect(await screen.findByRole('dialog', { name: 'Q-0002 · Baju sukan SK Losong' })).toBeInTheDocument()
    expect(screen.getByText('Continue this draft quotation')).toBeInTheDocument()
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

    await screen.findByRole('dialog')

    for (const hidden of [/Discount/, /Tax Rate/, /Deposit/, /Cutting Pattern/, /Additional Items/]) {
      expect(screen.queryByText(hidden)).not.toBeInTheDocument()
    }
  })

  it('opens Add New Customer from New Customer on a draft', async () => {
    show(2)
    await screen.findByRole('dialog')

    fireEvent.click(screen.getByRole('button', { name: 'New Customer' }))

    expect(screen.getByRole('dialog', { name: 'Add New Customer' })).toBeInTheDocument()
  })

  it('locks a sent quotation and keeps its link', async () => {
    show(1)

    expect(await screen.findByRole('dialog', { name: 'Q-0001 · Baju Sukan Tahunan' })).toBeInTheDocument()
    expect(screen.getByText(/This quotation has been sent/)).toBeInTheDocument()
    expect(screen.getByLabelText('Job Title / Description')).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save Document' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add item' })).not.toBeInTheDocument()
    expect(screen.getByLabelText("The customer's link")).toBeInTheDocument()
    // Twenty size entries, one row each, under one heading row.
    expect(screen.getAllByRole('row').filter(one => one.className.includes('irow'))).toHaveLength(21)
  })

  it('adds the row when Enter is pressed in Qty, and empties Qty for the next one', async () => {
    show(2)

    await addRow('M', '10')
    expect(itemRows()).toHaveLength(1)
    expect(within(itemRows()[0]).getByText('10')).toBeInTheDocument()

    const qty = screen.getByRole('textbox', { name: 'Quantity' })
    expect(qty).toHaveValue('')
    fireEvent.change(qty, { target: { value: '5' } })
    expect(qty).toHaveValue('5')
  })

  it('shows the rows in size order, whatever order they were added in', async () => {
    show(2)

    await addRow('XL', '2')
    await addRow('S', '3')
    await addRow('L', '1')

    expect(itemRows().map(row => row.querySelector('.c-size')?.textContent)).toEqual(['S', 'L', 'XL'])
  })

  it('sends a row back to Choose when its collar is taken out, and holds Save until one is picked', async () => {
    show(2)
    await screen.findByRole('dialog')

    fireEvent.change(await screen.findByLabelText(/Collar Style/), { target: { value: '6' } })
    fireEvent.click(screen.getByRole('button', { name: 'Multi-Collar Order' }))
    await addRow('M', '4')

    expect(within(itemRows()[0]).getByRole('combobox')).toHaveDisplayValue('Collar Zip')

    fireEvent.click(screen.getByRole('button', { name: 'Collar Zip' }))

    expect(within(itemRows()[0]).getByRole('combobox')).toHaveDisplayValue('Choose')
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a collar for every item before saving.')
    expect(screen.getByRole('button', { name: 'Save Document' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Polo' }))
    fireEvent.change(within(itemRows()[0]).getByRole('combobox'), { target: { value: '7' } })
    expect(screen.getByRole('button', { name: 'Save Document' })).toBeEnabled()
  })

  it('asks before closing with unsaved changes, and not without', async () => {
    const asked = vi.spyOn(window, 'confirm').mockReturnValue(false)
    show(2)
    await screen.findByRole('dialog')

    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(asked).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Job Title / Description'), { target: { value: 'Baju baru' } })
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(asked).toHaveBeenCalledTimes(1)

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(asked).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('finds a customer by part of the name or the phone, and picks one on click', async () => {
    show(2)
    const box = await screen.findByRole('combobox', { name: 'Customer' })

    fireEvent.focus(box)
    fireEvent.change(box, { target: { value: 'seri' } })
    expect(within(screen.getByRole('listbox')).getAllByRole('option')).toHaveLength(1)
    // The phone in the list reads like the Customers list, not as raw digits.
    expect(within(screen.getByRole('listbox')).getByText('012-345 6789')).toBeInTheDocument()

    fireEvent.change(box, { target: { value: '0987' } })
    fireEvent.mouseDown(within(screen.getByRole('listbox')).getByRole('button', { name: /Losong/ }))

    expect(box).toHaveValue('Sekolah Kebangsaan Losong')
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
  })
})

/** The form as the app opens it, at /orders/new or /orders/2, so Save can move the address. */
function showAt(address: string) {
  function Page() {
    const { id } = useParams()
    return <OrderDeskScreen orderId={id === 'new' ? 'new' : Number(id)} />
  }
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <MemoryRouter initialEntries={[address]}>
        <Routes>
          <Route path="/orders/:id" element={<Page />} />
          <Route path="/orders" element={<p>The list</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

/** The sample site cannot save, so the server's answer is played here. */
function serverSaves() {
  return vi.spyOn(sampleData, 'saveOrder').mockImplementation((async (id: number, typed: TypedOrder) => ({
    ...(await sampleData.order(2)),
    id,
    number: `Q-${String(id).padStart(4, '0')}`,
    jobTitle: typed.jobTitle,
    version: typed.version + 1,
  })) as unknown as () => Promise<Order>)
}

describe('saving, new quote and delete draft', () => {
  it('makes no draft for New Quote until Save Document, and then only one', async () => {
    const started = vi.spyOn(sampleData, 'startOrder')
    const saved = serverSaves()
    showAt('/orders/new')

    expect(await screen.findByRole('dialog', { name: 'New Quotation' })).toBeInTheDocument()
    expect(started).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Delete draft' })).not.toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Job Title / Description'), { target: { value: 'JERSI BARU' } })
    // Two fast clicks: the second must not start a second draft.
    const button = screen.getByRole('button', { name: 'Save Document' })
    fireEvent.click(button)
    fireEvent.click(button)
    fireEvent.click(button)

    expect(await screen.findByRole('status')).toHaveTextContent('Saved')
    expect(started).toHaveBeenCalledTimes(1)
    expect(started).toHaveBeenCalledWith('JERSI BARU')
    expect(saved).toHaveBeenCalledTimes(1)
    // Now it is a saved draft, at its own address, so it can be deleted.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Delete draft' })).toBeInTheDocument())
  })

  it('says Saved after Save Document, until something is typed again', async () => {
    serverSaves()
    showAt('/orders/2')
    await screen.findByRole('dialog')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Save Document' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Saved')

    fireEvent.change(screen.getByLabelText('Job Title / Description'), { target: { value: 'Baju baru' } })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('keeps Prices Good Until after Save Document, so Send stays ready', async () => {
    serverSaves()
    showAt('/orders/2')
    await screen.findByRole('dialog')

    fireEvent.change(screen.getByLabelText('Prices Good Until'), { target: { value: '2099-12-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Document' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Saved')

    expect(screen.getByLabelText('Prices Good Until')).toHaveValue('2099-12-31')
    expect(screen.getByRole('button', { name: 'Send' })).toBeEnabled()
  })

  it('keeps Prices Good Until when New Quote is saved and moves to its draft', async () => {
    serverSaves()
    showAt('/orders/new')
    await screen.findByRole('dialog', { name: 'New Quotation' })

    fireEvent.change(screen.getByLabelText('Job Title / Description'), { target: { value: 'JERSI BARU' } })
    fireEvent.change(screen.getByLabelText('Prices Good Until'), { target: { value: '2099-12-31' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save Document' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Delete draft' })).toBeInTheDocument())

    expect(screen.getByLabelText('Prices Good Until')).toHaveValue('2099-12-31')
  })

  it('deletes a draft only after asking', async () => {
    const deleted = vi.spyOn(sampleData, 'deleteOrder').mockResolvedValue(undefined)
    showAt('/orders/2')
    await screen.findByRole('dialog')

    fireEvent.click(screen.getByRole('button', { name: 'Delete draft' }))
    expect(await screen.findByText('Delete draft Q-0002? This cannot be undone.')).toBeInTheDocument()

    // Cancel asks nothing of the server.
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(deleted).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Delete draft' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete draft' })[1])
    await waitFor(() => expect(deleted).toHaveBeenCalledWith(2))
    expect(await screen.findByText('The list')).toBeInTheDocument()
  })

  it('offers no Delete draft on a sent quotation', async () => {
    showAt('/orders/1')
    await screen.findByRole('dialog')

    expect(screen.queryByRole('button', { name: 'Delete draft' })).not.toBeInTheDocument()
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

const itemRows = () =>
  screen.getAllByRole('row').filter(row => row.className.includes('irow') && !row.className.includes('hd'))

async function addRow(size: string, quantity: string) {
  const sizeBox = await screen.findByRole('combobox', { name: 'Size' })
  const option = within(sizeBox).getByRole('option', { name: size })
  fireEvent.change(sizeBox, { target: { value: option.getAttribute('value') } })
  const qty = screen.getByRole('textbox', { name: 'Quantity' })
  fireEvent.change(qty, { target: { value: quantity } })
  fireEvent.keyDown(qty, { key: 'Enter' })
}
