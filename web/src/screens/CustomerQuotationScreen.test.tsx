import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import CustomerQuotationScreen from './CustomerQuotationScreen'
import { sampleLink } from '../lib/api/demo'

/**
 * The page a customer opens from the link, laid out like canvas-F
 * CustomerQuote.html.
 *
 * <p>Run against the sample data, which is a made-up order as the
 * server worked it out. So this also checks the figure the whole project is
 * measured against: RM 1,734.00 on 55 helai.
 */
function show(token: string) {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <CustomerQuotationScreen token={token} />
    </QueryClientProvider>,
  )
}

describe('the customer\'s page', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('shows the shop, the order and the total', async () => {
    show(sampleLink)

    expect(await screen.findByRole('heading', { level: 1, name: 'Quotation' })).toBeInTheDocument()
    expect(screen.getByText('Q-0001')).toBeInTheDocument()
    expect(screen.getByText('15 Nov 2026')).toBeInTheDocument()
    expect(screen.getByText('Kelab Sukan Seri Indah')).toBeInTheDocument()
    expect(screen.getByText('Baju Sukan Tahunan')).toBeInTheDocument()
    expect(screen.getByText('55 pcs')).toBeInTheDocument()

    // The figure the whole project is measured against, read off the Grand
    // total row rather than from anywhere on the page it happens to appear.
    const summary = within(screen.getByRole('group', { name: 'Price summary' }))
    expect(summary.getByText('Grand total').parentElement).toHaveTextContent('RM 1,734.00')
  })

  it('offers a reply on WhatsApp to the shop and a PDF, but no Accept button', async () => {
    show(sampleLink)

    // The reply opens with the agreement already typed.
    expect(await screen.findByRole('link', { name: 'Reply on WhatsApp' }))
      .toHaveAttribute('href', `https://wa.me/60123456789?text=${encodeURIComponent(
        'Salam, saya setuju quotation Q-0001.\n\nHi, I agree to quotation Q-0001.')}`)
    expect(screen.getByRole('button', { name: 'Download PDF' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Accept/ })).not.toBeInTheDocument()
  })

  it('hides what belongs on the invoice', async () => {
    const { container } = show(sampleLink)

    await screen.findByText('Q-0001')
    for (const hidden of ['Tax', 'Deposit', 'Balance', 'job sheet']) {
      expect(container.textContent).not.toContain(hidden)
    }
  })

  it('leaves out the general validity line from the shop terms when the quotation has its own Valid until date', async () => {
    const { container } = show(sampleLink)

    await screen.findByText('Q-0001')
    expect(container.textContent).toContain('Valid until')
    expect(container.textContent).not.toContain('Quotations are valid for 30 days')
    expect(container.textContent).toContain('Custom printed items cannot be returned once production starts.')
  })

  it('shows the issue date and the customer phone under Bill to', async () => {
    const { container } = show(sampleLink)

    await screen.findByText('Q-0001')
    expect(container.textContent).toContain('Issue date')
    expect(container.textContent).toContain('0123456789')
  })

  it('shows the sizes as one table, one row per style, with totals', async () => {
    show(sampleLink)

    const sizes = within(await screen.findByRole('region', { name: 'Size & quantity' }))

    expect(sizes.getAllByRole('columnheader').map(cell => cell.textContent))
      .toEqual(['Style', 'S', 'M', 'L', 'XL', 'Total'])

    // Five garment groups, three of them the same style, read as three rows.
    const rows = sizes.getAllByRole('row').map(row => row.firstChild?.textContent)
    expect(rows).toEqual([
      'Style',
      'Collar Zip Long sleeve',
      'Roundneck Long sleeve',
      'Roundneck Short sleeve',
      'Total',
    ])

    const shortSleeve = within(sizes.getAllByRole('row')[3])
    expect(shortSleeve.getAllByRole('cell').map(cell => cell.textContent)).toEqual(['8', '14', '9', '3', '34'])

    const total = within(sizes.getAllByRole('row')[4])
    expect(total.getAllByRole('cell').map(cell => cell.textContent)).toEqual(['13', '23', '14', '5', '55'])
  })

  it('keeps the RM 0.00 size lines, which are the shop workings, off the page', async () => {
    const { container } = show(sampleLink)

    await screen.findByText('Q-0001')
    expect(container.textContent).not.toContain('every one at RM 0.00')
    expect(container.querySelector('details')).toBeNull()

    // The lines that carry a price stay.
    expect(screen.getByText('Collar Zip')).toBeInTheDocument()
    expect(screen.getByText('Artwork setup')).toBeInTheDocument()
  })

  it('says at the top when the quotation has expired', async () => {
    // Only the clock is faked; the sample quote is valid until 15 Nov 2026.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 24))
    show(sampleLink)

    const notice = await screen.findByRole('status')
    expect(notice).toHaveTextContent('Tamat tempoh / Expired')
    expect(notice).toHaveTextContent('Prices may have changed. Please ask us for a new quotation.')
    // The page stays readable underneath.
    expect(screen.getByText('Artwork setup')).toBeInTheDocument()
  })

  it('shows no expired notice while the quotation is still good', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 10))
    show(sampleLink)

    await screen.findByText('Q-0001')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('never shows anything written for the shop', async () => {
    const { container } = show(sampleLink)

    await screen.findByText('Q-0001')
    expect(container.textContent).not.toContain('pays late')
    expect(container.textContent).not.toContain('0987654321')
  })

  it('uses no em or en dashes anywhere', async () => {
    const { container } = show(sampleLink)

    await screen.findByText('Q-0001')
    expect(container.textContent).not.toMatch(/[–—]/)
  })

  it('says plainly when a link opens nothing', async () => {
    show('a-link-that-was-never-given-out')

    expect(await screen.findByText(/does not open a quotation/)).toBeInTheDocument()
  })
})
