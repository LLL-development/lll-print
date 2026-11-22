import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import OverviewScreen from './OverviewScreen'

/**
 * The first screen of the morning.
 *
 * <p>Most of this page stands empty until printing and jobs are built.
 * The tests hold it to saying so plainly, because a section that shows nothing
 * and explains nothing is the failure this screen is most likely to drift
 * into.
 */
function show() {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <MemoryRouter>
        <OverviewScreen />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('the overview', () => {
  it('holds the same sections as the screen it is modelled on', async () => {
    show()

    await screen.findByText('Today’s work')

    for (const heading of ['Today’s work', 'Tasks', 'Orders started']) {
      expect(screen.getByText(heading)).toBeInTheDocument()
    }

    // The reference opens with two wide cards, one watching stock and one
    // sequencing print runs. Neither is a thing this shop does, so neither is
    // here, and neither comes back as a box saying "not built yet" for ever.
    expect(screen.queryByText(/stock/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/message reader/i)).not.toBeInTheDocument()
  })

  it('counts the drafts and the orders waiting on a customer', async () => {
    show()

    // The sample holds one order sent and not answered. The count starts at
    // nought and fills when the orders arrive, so it is waited for.
    const pending = await screen.findByText('Pending')

    await waitFor(() => {
      expect(pending.parentElement?.textContent).toContain('1')
    })

    const drafts = screen.getByText('Drafts')
    expect(drafts.parentElement?.textContent).toContain('1')
  })

  it('says why a section is empty rather than showing an empty box', async () => {
    show()

    await screen.findByText('Today’s work')

    expect(screen.getAllByText(/not built yet/).length).toBeGreaterThan(0)
  })

  it('has no money on it, because no total is worked out in the browser', async () => {
    show()

    await screen.findByText('Today’s work')

    expect(screen.queryByText(/RM/)).not.toBeInTheDocument()
  })

  it('offers the period to look at, with one chosen', async () => {
    show()

    await screen.findByText('Today’s work')

    const week = screen.getByRole('button', { name: 'Week' })
    expect(week).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(screen.getByRole('button', { name: 'Month' }))

    expect(screen.getByRole('button', { name: 'Month' })).toHaveAttribute('aria-pressed', 'true')
    expect(week).toHaveAttribute('aria-pressed', 'false')
  })
})
