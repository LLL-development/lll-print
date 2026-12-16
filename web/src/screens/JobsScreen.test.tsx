import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { data } from '../lib/api/source'
import type { Job } from '../lib/types'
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

/** The job card that shows this Q number. */
function jobRow(number: string): HTMLElement {
  const found = screen.getAllByRole('listitem')
    .find(item => item.classList.contains('job') && (item.textContent ?? '').includes(number))
  if (found === undefined) {
    throw new Error(`No job card for ${number}`)
  }
  return found
}

afterEach(() => {
  vi.restoreAllMocks()
})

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
    // The pieces still to make: 60 + 35 + 80. Q-0012 (18 pcs) was collected, so it does not count.
    expect(screen.getByText('175 pcs to make')).toBeInTheDocument()
  })

  it('counts the pieces to make from the jobs the search and filters leave on the list', async () => {
    show()
    await screen.findByText('JERSI HARI SUKAN SK BUKIT TUNGGAL')

    fireEvent.click(screen.getByRole('button', { name: /^Ready/ }))
    expect(screen.getByText('115 pcs to make')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'KORPORAT' } })
    expect(screen.getAllByRole('listitem').filter(item => item.classList.contains('job'))).toHaveLength(1)
    expect(screen.getByText('35 pcs to make')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nothing like this' } })
    expect(screen.getByText('0 pcs to make')).toBeInTheDocument()
  })

  it('shows 0 pcs to make on Completed, where every job is handed over', async () => {
    show()
    await screen.findByText('JERSI HARI SUKAN SK BUKIT TUNGGAL')

    fireEvent.click(screen.getByRole('button', { name: /^Completed/ }))
    expect(screen.getAllByRole('listitem').filter(item => item.classList.contains('job'))).toHaveLength(1)
    expect(screen.getByText('0 pcs to make')).toBeInTheDocument()
  })

  it('does not count a cancelled job in the pieces to make, and Cancelled shows 0', async () => {
    const sample = await data.jobs()
    vi.spyOn(data, 'jobs').mockResolvedValue(sample.map(job => job.id === 9
      ? { ...job, state: 'cancelled', group: 'cancelled', stageNow: 'Cancelled' } as Job
      : job))
    show()
    await screen.findByText('JERSI HARI SUKAN SK BUKIT TUNGGAL')

    // 60 + 80: Q-0009 (35 pcs) is cancelled and Q-0012 (18 pcs) collected.
    expect(screen.getByText('140 pcs to make')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Cancelled/ }))
    expect(screen.getAllByRole('listitem').filter(item => item.classList.contains('job'))).toHaveLength(1)
    expect(screen.getByText('0 pcs to make')).toBeInTheDocument()
  })

  it('asks in the app popup before Cancel job from the card, and Keep job does nothing', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    const cancel = vi.spyOn(data, 'cancelJob').mockImplementation(async id => data.job(id))
    show()
    await screen.findByText('JERSI HARI SUKAN SK BUKIT TUNGGAL')

    fireEvent.click(within(cardOf('JERSI HARI SUKAN SK BUKIT TUNGGAL')).getByRole('button', { name: 'More actions' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cancel job' }))
    const asked = screen.getByRole('alertdialog', { name: 'Cancel job Q-0007? It cannot be moved after this.' })
    fireEvent.click(within(asked).getByRole('button', { name: 'Keep job' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(cancel).not.toHaveBeenCalled()

    fireEvent.click(within(cardOf('JERSI HARI SUKAN SK BUKIT TUNGGAL')).getByRole('button', { name: 'More actions' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Cancel job' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel job' }))
    await waitFor(() => expect(cancel).toHaveBeenCalledWith(7))
    expect(confirm).not.toHaveBeenCalled()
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
    const overdue = screen.getByRole('button', { name: 'Overdue only' })
    expect(overdue).toHaveAttribute('title', 'Show overdue jobs only')
    fireEvent.click(overdue)
    expect(overdue).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getAllByRole('listitem').filter(item => item.classList.contains('job'))).toHaveLength(1)
    // The tab counts follow the Overdue only filter too, not just the list.
    expect(screen.getByRole('button', { name: /^All Jobs/ })).toHaveTextContent('All Jobs1')
  })

  it('has the job sheet, artwork and assign staff for each job', async () => {
    show()
    await screen.findByText('JERSI HARI SUKAN SK BUKIT TUNGGAL')
    const row = jobRow('Q-0007')

    fireEvent.click(within(row).getByRole('button', { name: 'More actions' }))
    expect(screen.getByRole('menuitem', { name: 'Copy tracking link' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Cancel job' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Assign staff' }))
    const assign = screen.getByRole('dialog', { name: 'Assign staff' })
    expect(within(assign).getByLabelText('Stage')).toHaveDisplayValue('Sewing (now)')
    expect(await within(assign).findByRole('option', { name: 'Ina (2 jobs open)' })).toBeInTheDocument()
    fireEvent.click(within(assign).getByRole('button', { name: 'Cancel' }))

    fireEvent.click(within(row).getByRole('button', { name: 'Artwork' }))
    expect(screen.getByRole('dialog', { name: 'Artwork' })).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0])

    fireEvent.click(within(row).getByRole('button', { name: 'Print job sheet' }))
    const sheet = screen.getByRole('dialog', { name: 'Job sheet Q-0007' })
    expect(within(sheet).getByText('Microfibre Eyelet')).toBeInTheDocument()
    expect(within(sheet).getByText('CIKGU ROSLI')).toBeInTheDocument()
    // The customer phone reads like the Customers list, not as raw digits.
    expect(within(sheet).getByText('012-300 0007')).toBeInTheDocument()
    fireEvent.click(within(sheet).getByRole('button', { name: '1 page' }))
    expect(within(sheet).queryByText('CIKGU ROSLI')).not.toBeInTheDocument()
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

  it('asks in the app popup before Restart and Cancel job, never the browser box', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    const restart = vi.spyOn(data, 'restartJob').mockImplementation(async id => data.job(id))
    const cancel = vi.spyOn(data, 'cancelJob').mockImplementation(async id => data.job(id))
    show(7)

    const popup = await screen.findByRole('dialog')
    fireEvent.click(within(popup).getByRole('button', { name: 'Restart' }))
    const askedRestart = screen.getByRole('alertdialog', { name: 'Restart the job? Every stage goes back to waiting.' })
    fireEvent.click(within(askedRestart).getByRole('button', { name: 'Cancel' }))
    expect(restart).not.toHaveBeenCalled()
    fireEvent.click(within(popup).getByRole('button', { name: 'Restart' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Restart' }))
    await waitFor(() => expect(restart).toHaveBeenCalledWith(7))

    fireEvent.click(await within(popup).findByRole('button', { name: 'Cancel job' }))
    const askedCancel = screen.getByRole('alertdialog', { name: 'Cancel job Q-0007? It cannot be moved after this.' })
    fireEvent.click(within(askedCancel).getByRole('button', { name: 'Keep job' }))
    expect(cancel).not.toHaveBeenCalled()
    fireEvent.click(within(popup).getByRole('button', { name: 'Cancel job' }))
    fireEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Cancel job' }))
    await waitFor(() => expect(cancel).toHaveBeenCalledWith(7))
    expect(confirm).not.toHaveBeenCalled()
  })

  it('shows the job history in the popup, oldest first, with when and who', async () => {
    const sample = await data.job(7)
    vi.spyOn(data, 'jobs').mockResolvedValue([{
      ...sample,
      history: [
        { kind: 'collected', stage: null, at: '2026-12-15T01:18:00Z', by: 'Muflih' },
        { kind: 'hand_over_reopened', stage: null, at: '2026-12-15T01:19:00Z', by: 'Muflih' },
        { kind: 'stage_reopened', stage: 'Printing', at: '2026-12-15T01:20:00Z', by: null },
      ],
    }])
    show(7)

    const popup = await screen.findByRole('dialog')
    const lines = within(within(popup).getByRole('region', { name: 'Job history' })).getAllByRole('listitem')
    expect(lines.map(line => line.textContent)).toEqual([
      'Collected15 Dec, 9:18 am · Muflih',
      'Hand over re-opened15 Dec, 9:19 am · Muflih',
      'Printing re-opened15 Dec, 9:20 am',
    ])
  })

  it('shows no job history section when there is none', async () => {
    show(9)

    const popup = await screen.findByRole('dialog')
    expect(within(popup).queryByRole('region', { name: 'Job history' })).not.toBeInTheDocument()
  })

  it('offers Hand over once every stage is finished, and refuses on the sample site', async () => {
    show(16)

    const popup = await screen.findByRole('dialog')
    fireEvent.click(within(popup).getByRole('button', { name: 'Hand over' }))
    expect(within(popup).getByRole('radio', { name: 'Sent out' })).toHaveAttribute('aria-checked', 'true')

    // Sent out needs a delivery address before anything is sent.
    fireEvent.click(within(popup).getByRole('button', { name: 'Confirm' }))
    expect(within(popup).getByRole('alert')).toHaveTextContent('Type the delivery address.')
    fireEvent.change(within(popup).getByLabelText('Delivery address'), { target: { value: '12 Jalan Mawar, Kajang' } })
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
