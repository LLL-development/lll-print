import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'

import JobsScreen from './JobsScreen'

/**
 * Print Jobs, laid out like canvas-F Jobs.html, on the sample jobs. Their
 * dates are counted from the real today, so the screen gets the real today
 * too: Q-0007 is 2 days late, Q-0009 due today, Q-0016 due tomorrow, and
 * Q-0012 was collected.
 */
function show(openId: number | null = null) {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <MemoryRouter>
        <JobsScreen openId={openId} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const cardOf = (title: string) => screen.getByRole('button', { name: title }).closest('li') as HTMLElement

describe('print jobs', () => {
  it('shows the four counts the board shows', async () => {
    show()
    await screen.findByText('JERSI HARI SUKAN SK BUKIT TUNGGAL')

    const value = (label: string) => [...document.querySelectorAll('.stat')]
      .find(card => card.querySelector('.slab')?.textContent === label)?.querySelector('.sval')?.textContent
    expect(value('Overdue')).toBe('1')
    expect(value('Due today')).toBe('1')
    expect(value('This week')).toBe('1')
    expect(value('On track')).toBe('2')
    // 60 + 35 + 80 pieces still in the shop.
    expect(screen.getByText('175 Units')).toBeInTheDocument()
  })

  it('marks the late job and names its stage', async () => {
    show()
    await screen.findByText('JERSI HARI SUKAN SK BUKIT TUNGGAL')

    const late = cardOf('JERSI HARI SUKAN SK BUKIT TUNGGAL')
    expect(late).toHaveClass('late')
    expect(within(late).getByText('Sewing')).toBeInTheDocument()
    expect(within(late).getByText('Late 2 days')).toBeInTheDocument()
    expect(within(cardOf('BAJU KORPORAT ALAM JAYA')).getByText('+1')).toHaveAttribute('title', 'Sublimation')
  })

  it('narrows by stage chip and by the Overdue toggle', async () => {
    show()
    await screen.findByText('JERSI HARI SUKAN SK BUKIT TUNGGAL')

    fireEvent.click(screen.getByRole('button', { name: /^Ready/ }))
    expect(screen.queryByRole('button', { name: 'JERSI HARI SUKAN SK BUKIT TUNGGAL' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'BAJU KORPORAT ALAM JAYA' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /^All Jobs/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Overdue' }))
    expect(screen.getAllByRole('listitem').filter(item => item.classList.contains('job'))).toHaveLength(1)
  })

  it('hides the buttons for what is not built yet', async () => {
    show()
    await screen.findByText('JERSI HARI SUKAN SK BUKIT TUNGGAL')

    expect(screen.queryByRole('button', { name: /job sheet/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /artwork/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'More actions for Q-0007' }))
    expect(screen.queryByText('Assign staff')).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Copy tracking link' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Cancel job' })).toBeInTheDocument()
  })

  it('opens the job popup with Start only on the next stage', async () => {
    show(7)

    const popup = await screen.findByRole('dialog')
    expect(within(popup).getByText('Production journey')).toBeInTheDocument()
    // Printing finished, Sewing in progress, Packing waits.
    expect(within(popup).getByRole('button', { name: 'Re-open' })).toBeInTheDocument()
    expect(within(popup).getByRole('button', { name: 'Finish' })).toBeInTheDocument()
    for (const start of within(popup).getAllByRole('button', { name: 'Start' })) {
      expect(start).toBeDisabled()
    }
    expect(within(popup).getByText('Sent out / Collected')).toBeInTheDocument()
  })

  it('offers Hand over once every stage is finished, and refuses on the sample site', async () => {
    show(16)

    const popup = await screen.findByRole('dialog')
    fireEvent.click(within(popup).getByRole('button', { name: 'Hand over' }))
    expect(within(popup).getByRole('radio', { name: 'Sent out' })).toHaveAttribute('aria-checked', 'true')

    fireEvent.click(within(popup).getByRole('button', { name: 'Confirm' }))
    expect(await within(popup).findByRole('alert')).toHaveTextContent('nothing can be saved')
  })

  it('opens Edit job with the names and numbers, and warns when the pieces change', async () => {
    show(7)

    const popup = await screen.findByRole('dialog')
    fireEvent.click(within(popup).getByRole('button', { name: 'Edit job' }))

    const edit = await screen.findByRole('dialog', { name: 'Edit job' })
    expect(within(edit).getByDisplayValue('CIKGU ROSLI')).toBeInTheDocument()
    expect(within(edit).getByText('60 pcs')).toBeInTheDocument()
    expect(within(edit).queryByText('Pieces changed.')).not.toBeInTheDocument()

    fireEvent.click(within(edit).getByRole('button', { name: '+ Add row' }))
    expect(within(edit).getByText('61 pcs')).toBeInTheDocument()
    expect(within(edit).getByText('Pieces changed.')).toBeInTheDocument()
  })
})
