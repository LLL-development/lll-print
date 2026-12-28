import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { data } from '../lib/api/source'
import type { Order } from '../lib/types'
import OrdersScreen from './OrdersScreen'

/**
 * Documents, laid out like canvas-F Orders.html. Quotations only for now.
 *
 * <p>The clock is handed in, because whether a quote has expired depends on
 * the day. The sample quote is valid until 15 November 2026.
 */
function show(today = new Date(2026, 10, 4)) {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <MemoryRouter>
        <OrdersScreen today={today} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const statusBox = () => screen.getByRole('combobox', { name: 'Quote status' })

afterEach(() => {
  vi.restoreAllMocks()
})

describe('documents', () => {
  it('is one table, with a row for each quotation', async () => {
    show()

    await screen.findByText('Q-0001')

    expect(screen.getAllByRole('table')).toHaveLength(1)
    expect(screen.getAllByRole('columnheader').map(cell => cell.textContent))
      .toEqual(['Doc ID', 'Customer', 'Title', 'Amount', 'Status', 'Actions'])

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

  it('shows only what the server can fill today', async () => {
    show()

    await screen.findByText('Q-0001')

    // The sent date and the print method are not in the quotation list yet.
    expect(screen.queryByRole('columnheader', { name: 'Date' })).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Service' })).not.toBeInTheDocument()
    expect(screen.queryByText('Total pieces')).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: 'Time' })).not.toBeInTheDocument()
  })

  it('adds up the totals the server worked out, quote by quote', async () => {
    show()

    await screen.findByText('Q-0001')

    const totals = within(screen.getByRole('list', { name: 'Totals' }))
    const quoted = totals.getByText('Total quoted').closest('li') as HTMLElement
    const waiting = totals.getByText('Waiting on customer').closest('li') as HTMLElement

    expect(within(quoted).getByText('2 quotes')).toBeInTheDocument()
    expect(within(quoted).getByText('RM 1,734.00')).toBeInTheDocument()
    expect(within(waiting).getByText('1 quote')).toBeInTheDocument()
    expect(within(waiting).getByText('RM 1,734.00')).toBeInTheDocument()
  })

  it('gives every row the same four action slots, and view on a sent quote', async () => {
    show()

    await screen.findByText('Q-0001')

    const rows = screen.getAllByRole('row').slice(1)
    // WhatsApp, View / Print, Confirm order, more: empty slots keep the columns in line.
    for (const row of rows) {
      expect(row.querySelector('.acts')?.children).toHaveLength(4)
      expect(within(row).getByRole('button', { name: 'More actions' })).toBeInTheDocument()
    }
    // View opens the customer's own page in a new tab, not the popup.
    const view = within(rows[0]).getByRole('link', { name: 'View / Print' })
    expect(view.getAttribute('href')).toMatch(/#\/q\/sample-link-not-a-real-one$/)
    expect(view).toHaveAttribute('target', '_blank')
    // WhatsApp opens with a ready message that carries the quotation link.
    const chat = await within(rows[0]).findByRole('link', { name: 'Send via WhatsApp' })
    const text = decodeURIComponent(chat.getAttribute('href')?.split('?text=')[1] ?? '')
    expect(chat.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/60123456789\?text=/)
    expect(text).toContain('sebut harga Q-0001')
    expect(text).toContain('here is quotation Q-0001')
    expect(text).toContain('#/q/sample-link-not-a-real-one')
    // A draft has no customer link yet: its menu has View and Delete draft.
    expect(within(rows[1]).queryByRole('link', { name: 'View / Print' })).not.toBeInTheDocument()
    fireEvent.click(within(rows[1]).getByRole('button', { name: 'More actions' }))
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['View', 'Delete draft'])
  })

  it('closes the More actions menu on Escape and on a click outside it', async () => {
    show()
    await screen.findByText('Q-0001')
    const rows = screen.getAllByRole('row')

    fireEvent.click(within(rows[1]).getByRole('button', { name: 'More actions' }))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()

    fireEvent.click(within(rows[1]).getByRole('button', { name: 'More actions' }))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.mouseDown(document.body)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('narrows to one status, and says so when nothing is left', async () => {
    show()

    await screen.findByText('Q-0001')

    fireEvent.change(statusBox(), { target: { value: 'draft' } })

    expect(screen.queryByText('Q-0001')).not.toBeInTheDocument()
    expect(screen.getByText('Q-0002')).toBeInTheDocument()

    fireEvent.change(statusBox(), { target: { value: 'cancelled' } })

    expect(screen.getByText(/No quotations found/)).toBeInTheDocument()
  })

  it('marks a sent quote as expired once its valid-until day has passed', async () => {
    show(new Date(2026, 10, 23))

    await screen.findByText('Q-0001')

    const rows = screen.getAllByRole('row')
    expect(within(rows[1]).getByText('Expired')).toBeInTheDocument()
    expect(within(rows[1]).queryByText('Pending')).not.toBeInTheDocument()

    fireEvent.change(statusBox(), { target: { value: 'expired' } })

    expect(screen.getByText('Q-0001')).toBeInTheDocument()
    expect(screen.queryByText('Q-0002')).not.toBeInTheDocument()
  })

  it('leaves an expired quote out of Pending', async () => {
    show(new Date(2026, 10, 23))

    await screen.findByText('Q-0001')
    fireEvent.change(statusBox(), { target: { value: 'sent' } })
    expect(screen.queryByText('Q-0001')).not.toBeInTheDocument()
    expect(screen.getByText(/No quotations found/)).toBeInTheDocument()
  })

  it('keeps a sent quote still in date under Pending', async () => {
    show(new Date(2026, 10, 4))

    await screen.findByText('Q-0001')
    fireEvent.change(statusBox(), { target: { value: 'sent' } })
    expect(screen.getByText('Q-0001')).toBeInTheDocument()
  })

  it('finds a quotation by its number, its title or its customer', async () => {
    show()

    await screen.findByText('Q-0001')

    const box = screen.getByRole('searchbox', { name: 'Search documents' })

    fireEvent.change(box, { target: { value: 'losong' } })
    expect(screen.getByText('Q-0002')).toBeInTheDocument()
    expect(screen.queryByText('Q-0001')).not.toBeInTheDocument()

    fireEvent.change(box, { target: { value: 'Q-0001' } })
    expect(screen.getByText('Q-0001')).toBeInTheDocument()
    expect(screen.queryByText('Q-0002')).not.toBeInTheDocument()
  })

  it('gives a keyboard the number itself to open the quotation with', async () => {
    show()

    await screen.findByText('Q-0001')

    expect(screen.getByRole('button', { name: 'Q-0001' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Q-0002' })).toBeInTheDocument()
  })

  it('opens the quotation from a click anywhere on its row, but not from the row icons', async () => {
    const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queries}>
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<OrdersScreen today={new Date(2026, 10, 4)} />} />
            <Route path="/orders/:id" element={<p>Popup opened</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await screen.findByText('Q-0001')
    const row = screen.getAllByRole('row')[1]

    // The row icons do only their own job.
    fireEvent.click(within(row).getByRole('link', { name: 'Send via WhatsApp' }))
    fireEvent.click(within(row).getByRole('link', { name: 'View / Print' }))
    fireEvent.click(within(row).getByRole('button', { name: 'More actions' }))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(screen.queryByText('Popup opened')).not.toBeInTheDocument()

    // The empty part of the row, here the amount cell, opens the popup.
    fireEvent.click(within(row).getByText('RM 1,734.00'))
    expect(await screen.findByText('Popup opened')).toBeInTheDocument()
  })

  it('does not stop to ask what the order is called', async () => {
    show()

    await screen.findByText('Q-0001')

    // The reference opens the form straight away and the job title is a field
    // inside it.
    fireEvent.click(screen.getByRole('button', { name: /New Quote/ }))

    expect(screen.queryByLabelText('What is the order called?')).not.toBeInTheDocument()
    expect(screen.queryByText('What is the order called?')).not.toBeInTheDocument()
  })

  it('has no em or en dash in its text', async () => {
    const { container } = show()

    await screen.findByText('Q-0001')

    expect(container.textContent).not.toMatch(/[–—]/)
  })
})

describe('the invoices side', () => {
  async function showInvoices() {
    const shown = show()
    await screen.findByText('Q-0001')
    fireEvent.click(await screen.findByRole('button', { name: /^Invoices/ }))
    await screen.findByText('INV-0004')
    return shown
  }

  it('toggles from Quotations to Invoices, each with its count', async () => {
    show()

    await screen.findByText('Q-0001')
    const toggle = within(screen.getByRole('group', { name: 'Show' }))
    expect(toggle.getByRole('button', { name: /Quotations/ })).toHaveAttribute('aria-pressed', 'true')
    expect(await toggle.findByRole('button', { name: 'Invoices4' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('lists the invoices with date, service and what is still due', async () => {
    await showInvoices()

    expect(screen.getAllByRole('columnheader').map(cell => cell.textContent))
      .toEqual(['Doc ID', 'Date', 'Customer', 'Service', 'Amount', 'Status', 'Actions'])

    const rows = screen.getAllByRole('row')
    expect(rows).toHaveLength(5)
    expect(within(rows[1]).getByText('16 Nov 2026')).toBeInTheDocument()
    expect(within(rows[1]).getByText('Paid')).toBeInTheDocument()
    expect(within(rows[3]).getByText('Unpaid · Due RM 1,890.00')).toBeInTheDocument()
    expect(within(rows[3]).getByText('+1')).toHaveAttribute('title', 'Sublimation')
    // Part paid says so, and keeps the amount still due.
    expect(within(rows[4]).getByText('Part paid · Due RM 1,225.00')).toBeInTheDocument()
  })

  it('labels the invoice of a cancelled job, and keeps its amounts and payment state', async () => {
    const sample = await data.invoices()
    vi.spyOn(data, 'invoices').mockResolvedValue(sample.map(invoice => invoice.number === 'INV-0001'
      ? { ...invoice, jobCancelled: true }
      : invoice))
    await showInvoices()

    const row = screen.getByText('INV-0001').closest('tr') as HTMLElement
    expect(within(row).getByText('Job cancelled')).toBeInTheDocument()
    expect(within(row).getByText('Part paid · Due RM 1,225.00')).toBeInTheDocument()
    expect(screen.getAllByText('Job cancelled')).toHaveLength(1)
  })

  it('adds up invoiced, paid and unpaid like the board', async () => {
    await showInvoices()

    const totals = within(screen.getByRole('list', { name: 'Totals' }))
    const cardOf = (label: string) => within(totals.getByText(label).closest('li') as HTMLElement)
    expect(cardOf('Total invoiced').getByText('RM 6,420.00')).toBeInTheDocument()
    expect(cardOf('Paid').getByText('RM 3,305.00')).toBeInTheDocument()
    expect(cardOf('Unpaid').getByText('RM 3,115.00')).toBeInTheDocument()
    expect(cardOf('Unpaid').getByText('2 due')).toBeInTheDocument()
  })

  it('narrows by payment', async () => {
    await showInvoices()

    fireEvent.change(screen.getByRole('combobox', { name: 'Payment' }), { target: { value: 'part_paid' } })

    expect(screen.getByText('INV-0001')).toBeInTheDocument()
    expect(screen.queryByText('INV-0004')).not.toBeInTheDocument()
  })

  it('gives every invoice row WhatsApp and View invoice, and Record payment only while unpaid', async () => {
    await showInvoices()

    for (const [number, owing] of [['INV-0001', true], ['INV-0002', true], ['INV-0003', false], ['INV-0004', false]] as const) {
      const row = screen.getByText(number).closest('tr') as HTMLElement
      expect(row.querySelector('.acts')?.children).toHaveLength(4)
      const chat = within(row).getByRole('link', { name: 'Send via WhatsApp' })
      expect(decodeURIComponent(chat.getAttribute('href') ?? '')).toContain(`invois ${number}`)
      const view = within(row).getByRole('link', { name: 'View / Print' })
      expect(view).toHaveAttribute('target', '_blank')
      expect(view.getAttribute('href')).toContain('#/i/sample-invoice-')
      expect(within(row).queryByRole('button', { name: 'Record payment' }) !== null).toBe(owing)
    }
  })

  it('opens the customer invoice, and offers Record payment only while money is due', async () => {
    await showInvoices()

    const first = screen.getByText('INV-0001').closest('tr') as HTMLElement
    const paid = screen.getByText('INV-0004').closest('tr') as HTMLElement
    expect(within(first).getByRole('link', { name: 'View / Print' }).getAttribute('href'))
      .toMatch(/#\/i\/sample-invoice-inv0001$/)
    expect(within(paid).queryByRole('button', { name: 'Record payment' })).not.toBeInTheDocument()

    fireEvent.click(within(first).getByRole('button', { name: 'Record payment' }))
    const popup = await screen.findByRole('dialog', { name: 'Record payment' })
    expect(within(popup).getByText('INV-0001 · Pn. Aminah · JERSI HARI SUKAN SK BUKIT TUNGGAL')).toBeInTheDocument()

    fireEvent.change(within(popup).getByLabelText('Amount received'), { target: { value: '200' } })
    expect(within(popup).getByText('RM 1,025.00', { selector: 'b' })).toBeInTheDocument()

    fireEvent.click(within(popup).getByRole('button', { name: 'Save payment' }))
    expect(await within(popup).findByRole('alert')).toHaveTextContent('nothing can be saved')
  })
})

describe('confirm order from the list', () => {
  it('is an icon and a menu item on a sent quote only', async () => {
    show()

    await screen.findByText('Q-0001')
    const rows = screen.getAllByRole('row')
    expect(within(rows[2]).queryByRole('button', { name: 'Confirm order' })).not.toBeInTheDocument()
    expect(within(rows[1]).getByRole('button', { name: 'Confirm order' })).toHaveAttribute('title', 'Confirm order')

    fireEvent.click(within(rows[1]).getByRole('button', { name: 'More actions' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Confirm order' }))

    expect(await screen.findByRole('dialog', { name: 'Confirm order' })).toBeInTheDocument()
  })

  it('shows the button busy and disabled while the full order loads', async () => {
    let arrive: (order: Order) => void = () => {}
    const full = await data.order(1)
    vi.spyOn(data, 'order').mockImplementation(() => new Promise(resolve => { arrive = resolve }))
    show()

    await screen.findByText('Q-0001')
    const button = within(screen.getByText('Q-0001').closest('tr') as HTMLElement)
      .getByRole('button', { name: 'Confirm order' })
    fireEvent.click(button)
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
    expect(button).toHaveAttribute('title', 'Opening Confirm order')
    // A second click while it loads does not ask again.
    fireEvent.click(button)
    expect(data.order).toHaveBeenCalledTimes(1)

    arrive(full)
    expect(await screen.findByRole('dialog', { name: 'Confirm order' })).toBeInTheDocument()
    expect(button).not.toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'false')
  })

  it('says so when the full order cannot be loaded, and lets you try again', async () => {
    const full = await data.order(1)
    vi.spyOn(data, 'order')
      .mockRejectedValueOnce(new Error('The server did not answer. Check that it is running.'))
      .mockResolvedValueOnce(full)
    show()

    await screen.findByText('Q-0001')
    const button = within(screen.getByText('Q-0001').closest('tr') as HTMLElement)
      .getByRole('button', { name: 'Confirm order' })
    fireEvent.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Confirm order could not open. The server did not answer. Check that it is running. Try again.')
    expect(screen.queryByRole('dialog', { name: 'Confirm order' })).not.toBeInTheDocument()
    expect(button).not.toBeDisabled()

    fireEvent.click(button)
    expect(await screen.findByRole('dialog', { name: 'Confirm order' })).toBeInTheDocument()
    expect(screen.queryByText(/Confirm order could not open/)).not.toBeInTheDocument()
  })

  it('also opens on an expired quote', async () => {
    show(new Date(2026, 10, 23))

    await screen.findByText('Q-0001')
    const row = screen.getByText('Q-0001').closest('tr') as HTMLElement
    fireEvent.click(within(row).getByRole('button', { name: 'Confirm order' }))
    expect(await screen.findByRole('dialog', { name: 'Confirm order' })).toBeInTheDocument()
  })
})
