import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { session } from '../lib/session'
import DeskApp from './App'

/**
 * The customer's links open their own page straight from the address, whether
 * or not someone is signed in on this browser, the same as `#/q/...`.
 */

function signedIn() {
  window.localStorage.setItem('lll-print.desk.token', 'sample')
  window.localStorage.setItem('lll-print.desk.account', JSON.stringify(
    { id: 1, name: 'Muflih', username: 'admin', role: 'admin', admin: true, grants: [] }))
}

function openAt(hash: string) {
  window.location.hash = hash
  return render(<DeskApp />)
}

afterEach(() => {
  window.sessionStorage.clear()
  window.localStorage.clear()
  window.location.hash = ''
})

describe('customer links', () => {
  for (const who of ['signed out', 'signed in']) {
    it(`opens the invoice at #/i/... when ${who}`, async () => {
      if (who === 'signed in') signedIn()
      openAt('#/i/sample-invoice-inv0001')

      expect(await screen.findByRole('heading', { name: 'Invoice' })).toBeInTheDocument()
      expect(window.location.hash).toBe('#/i/sample-invoice-inv0001')
      expect(screen.queryByText('Store Overview')).not.toBeInTheDocument()
    })

    it(`opens track order at #/t/... when ${who}`, async () => {
      if (who === 'signed in') signedIn()
      openAt('#/t/sample-track-q0007')

      expect(await screen.findByText('Where your order is')).toBeInTheDocument()
      expect(window.location.hash).toBe('#/t/sample-track-q0007')
      expect(screen.queryByText('Store Overview')).not.toBeInTheDocument()
    })
  }
})

describe('print jobs', () => {
  it('keeps the search and filters when a job is opened and closed', async () => {
    signedIn()
    openAt('#/jobs')

    await screen.findByRole('button', { name: 'JERSI HARI SUKAN SK BUKIT TUNGGAL' })
    const jobCards = () => screen.getAllByRole('listitem').filter(item => item.classList.contains('job'))
    fireEvent.click(screen.getByRole('button', { name: 'Overdue only' }))
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'JERSI' } })
    expect(jobCards()).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'JERSI HARI SUKAN SK BUKIT TUNGGAL' }))
    const popup = await screen.findByRole('dialog')
    expect(window.location.hash).toMatch(/^#\/jobs\/\d+$/)
    expect(screen.getByRole('searchbox')).toHaveValue('JERSI')

    fireEvent.click(within(popup).getByRole('button', { name: 'Close' }))
    expect(window.location.hash).toBe('#/jobs')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('searchbox')).toHaveValue('JERSI')
    expect(screen.getByRole('button', { name: 'Overdue only' })).toHaveAttribute('aria-pressed', 'true')
    expect(jobCards()).toHaveLength(1)
  })
})

describe('one sign in for every tab of this browser', () => {
  function anotherTab(key: string | null) {
    // The browser tells the other tabs, never the one that made the change.
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key }))
    })
  }

  it('keeps the sign in where every tab can read it, not in this tab alone', () => {
    session.began('sample', { id: 1, name: 'Muflih', username: 'admin', role: 'admin', admin: true, grants: [] })

    expect(window.localStorage.getItem('lll-print.desk.token')).toBe('sample')
    expect(window.sessionStorage.getItem('lll-print.desk.token')).toBeNull()
    session.ended()
    expect(window.localStorage.getItem('lll-print.desk.token')).toBeNull()
    expect(window.localStorage.getItem('lll-print.desk.account')).toBeNull()
  })

  it('opens a new tab already signed in', async () => {
    signedIn()
    openAt('#/jobs')

    expect(await screen.findByRole('button', { name: 'JERSI HARI SUKAN SK BUKIT TUNGGAL' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Sign In' })).not.toBeInTheDocument()
  })

  it('signs this tab out when another tab signs out', async () => {
    signedIn()
    openAt('#/jobs')
    await screen.findByRole('button', { name: 'JERSI HARI SUKAN SK BUKIT TUNGGAL' })

    window.localStorage.removeItem('lll-print.desk.token')
    window.localStorage.removeItem('lll-print.desk.account')
    anotherTab('lll-print.desk.token')

    expect(await screen.findByRole('heading', { name: 'Sign In' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'JERSI HARI SUKAN SK BUKIT TUNGGAL' })).not.toBeInTheDocument()
  })

  it('signs this tab in when another tab signs in', async () => {
    // The test setup signs the owner in; this tab starts signed out.
    session.ended()
    openAt('#/jobs')
    expect(await screen.findByRole('heading', { name: 'Sign In' })).toBeInTheDocument()

    signedIn()
    anotherTab('lll-print.desk.account')

    expect(await screen.findByRole('button', { name: 'JERSI HARI SUKAN SK BUKIT TUNGGAL' })).toBeInTheDocument()
  })

  it('does not react to other things kept in storage', async () => {
    signedIn()
    openAt('#/jobs')
    await screen.findByRole('button', { name: 'JERSI HARI SUKAN SK BUKIT TUNGGAL' })

    anotherTab('something-else')

    expect(screen.getByRole('button', { name: 'JERSI HARI SUKAN SK BUKIT TUNGGAL' })).toBeInTheDocument()
  })
})
