import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import SettingsScreen from './SettingsScreen'

/** Settings, laid out like canvas-F Settings.html. */
function show() {
  const queries = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queries}>
      <SettingsScreen />
    </QueryClientProvider>,
  )
}

describe('settings', () => {
  it('has the three tabs and opens on Shop details', async () => {
    show()

    expect((await screen.findAllByRole('tab')).map(tab => tab.textContent))
      .toEqual(['Shop details', 'Production stages', 'Pricing rules', 'Staff'])
    expect(screen.getByRole('tab', { name: 'Shop details' })).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(screen.getByRole('tab', { name: 'Production stages' }))
    expect(screen.getAllByRole('textbox', { name: 'Stage name' }).map(box => (box as HTMLInputElement).value))
      .toEqual(['Printing', 'Sewing', 'Packing'])
  })

  it('shows each service with its own stages, and adds one', async () => {
    show()
    fireEvent.click(await screen.findByRole('tab', { name: 'Production stages' }))
    fireEvent.click(screen.getByRole('button', { name: /^Silkscreen/ }))

    expect(screen.getAllByRole('textbox', { name: 'Stage name' })).toHaveLength(4)

    fireEvent.change(screen.getByRole('textbox', { name: 'New stage name' }), { target: { value: 'Ironing' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add stage' }))

    expect(screen.getAllByRole('textbox', { name: 'Stage name' })).toHaveLength(5)
  })

  it('keeps the deposit and the add-on rules on Pricing rules', async () => {
    show()
    fireEvent.click(await screen.findByRole('tab', { name: 'Pricing rules' }))

    expect(screen.getByLabelText('Deposit')).toHaveValue('50')
    expect(screen.getAllByRole('textbox', { name: 'Add-on name' })).toHaveLength(9)
    expect(screen.getAllByRole('textbox', { name: 'Price' })[5]).toHaveValue('-2.00')
  })

  it('says the sample site cannot save', async () => {
    show()
    fireEvent.click(await screen.findByRole('tab', { name: 'Shop details' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('nothing can be saved')
  })
})
