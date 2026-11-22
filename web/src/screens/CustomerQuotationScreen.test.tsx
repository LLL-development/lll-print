import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import CustomerQuotationScreen from './CustomerQuotationScreen'
import { sampleLink } from '../lib/api/demo'

/**
 * The page a customer opens from the link.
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
  it('shows the shop, the order and the total', async () => {
    show(sampleLink)

    expect(await screen.findByText('LLL Print')).toBeInTheDocument()
    expect(screen.getByText('Q-0001')).toBeInTheDocument()
    expect(screen.getByText('Baju Sukan Tahunan')).toBeInTheDocument()
    expect(screen.getByText('55 pieces')).toBeInTheDocument()

    // The figure the whole project is measured against, read off the Total row
    // rather than from anywhere on the page it happens to appear.
    expect(screen.getByText('Total').closest('div')).toHaveTextContent('RM 1,734.00')
  })

  it('shows the five garments as one grid, sizes read across', async () => {
    show(sampleLink)

    await screen.findByText('The garments')

    // Only inside the garments, because the working out below lists every size
    // entry again as its own priced line.
    const garments = within(screen.getByRole('region', { name: 'The garments' }))

    // One grid, not five stacked tables.
    expect(garments.getAllByRole('table')).toHaveLength(1)

    // The sizes are the columns, named once each rather than five times.
    expect(garments.getAllByRole('columnheader').map(cell => cell.textContent))
      .toEqual(['Garment', 'S', 'M', 'L', 'XL', 'Pieces'])

    // Five garment groups, one row each. Three of them are the same neck and
    // sleeve, so the repeats are numbered rather than printed the same.
    expect(garments.getAllByRole('row').map(row => row.firstChild?.textContent))
      .toEqual([
        'Garment',
        'Collar Zip, Long sleeve',
        'Roundneck, Long sleeve',
        'Roundneck, Short sleeve (1)',
        'Roundneck, Short sleeve (2)',
        'Roundneck, Short sleeve (3)',
      ])

    // The first group is 3 + 4 + 2 + 1, which is ten pieces.
    const first = within(garments.getAllByRole('row')[1])
    expect(first.getAllByRole('cell').map(cell => cell.textContent))
      .toEqual(['3', '4', '2', '1', '10'])
  })

  it('folds the free size lines away but never drops one', async () => {
    show(sampleLink)

    await screen.findByText('The total')

    // Twenty size entries, every one of them priced at RM 0.00.
    const fold = screen.getByText(/The sizes, 20 lines, every one at RM 0.00/)
    expect(fold).toBeInTheDocument()

    // They are folded, not gone: opening the block shows them.
    const lines = within(fold.closest('details') as HTMLElement)
    expect(lines.getAllByText('Size')).toHaveLength(20)

    // And the lines that carry a price stay out in the open.
    expect(screen.getByText('Collar Zip')).toBeInTheDocument()
    expect(screen.getByText('Artwork setup')).toBeInTheDocument()
  })

  it('never shows anything written for the shop', async () => {
    const { container } = show(sampleLink)

    await screen.findByText('Q-0001')
    expect(container.textContent).not.toContain('WhatsApp')
    expect(container.textContent).not.toContain('pays late')
  })

  it('says plainly when a link opens nothing', async () => {
    show('a-link-that-was-never-given-out')

    expect(await screen.findByText(/does not open a quotation/)).toBeInTheDocument()
  })
})
