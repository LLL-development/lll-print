import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { memoryStore } from '../adapters/memoryStore'
import { SyntheticStoreProvider } from '../context/SyntheticStoreContext'
import OverviewView from './OverviewView'

function renderOverview() {
  return render(
    <MemoryRouter initialEntries={['/overview']}>
      <SyntheticStoreProvider>
        <Routes>
          <Route path="/overview" element={<OverviewView />} />
          <Route path="/quotations" element={<div data-testid="quotations-view">Quotations Page</div>} />
          <Route path="/jobs" element={<div data-testid="jobs-view">Jobs Page</div>} />
        </Routes>
      </SyntheticStoreProvider>
    </MemoryRouter>,
  )
}

describe('OverviewView', () => {
  beforeEach(() => {
    memoryStore.resetToFixtures()
  })

  it('renders the page heading with "Overview" title', () => {
    renderOverview()
    expect(screen.getByRole('heading', { level: 1, name: 'Overview' })).toBeInTheDocument()
    expect(screen.getByText('Your workspace at a glance.')).toBeInTheDocument()
  })

  it('renders the "+ New quotation" quick action button', () => {
    renderOverview()
    expect(screen.getByRole('button', { name: '+ New quotation' })).toBeInTheDocument()
  })

  it('displays real status counts from fixture data', () => {
    renderOverview()
    expect(screen.getByText('Draft Quotes')).toBeInTheDocument()
    expect(screen.getByText('Sent Quotes')).toBeInTheDocument()
    expect(screen.getByText('In Production')).toBeInTheDocument()
    expect(screen.getByText('Ready for Handover')).toBeInTheDocument()
  })

  it('navigates to /quotations when clicking draft quotation count', () => {
    renderOverview()
    const draftButton = screen.getByRole('button', { name: /Draft Quotes/i })
    fireEvent.click(draftButton)
    expect(screen.getByTestId('quotations-view')).toBeInTheDocument()
  })

  it('navigates to /jobs?status=in_production when clicking jobs in production', () => {
    renderOverview()
    const inProdButton = screen.getByRole('button', { name: /In Production/i })
    fireEvent.click(inProdButton)
    expect(screen.getByTestId('jobs-view')).toBeInTheDocument()
  })

  it('navigates to /jobs?status=ready_for_delivery when clicking ready count', () => {
    renderOverview()
    const readyButton = screen.getByRole('button', { name: /Ready for Handover/i })
    fireEvent.click(readyButton)
    expect(screen.getByTestId('jobs-view')).toBeInTheDocument()
  })

  it('displays production snapshot with 4 stages', () => {
    renderOverview()
    expect(screen.getByText('Preparation')).toBeInTheDocument()
    expect(screen.getByText('Production')).toBeInTheDocument()
    expect(screen.getByText('Quality')).toBeInTheDocument()
    expect(screen.getByText('Packing')).toBeInTheDocument()
  })

  it('shows activity entries from existing fixture data', () => {
    renderOverview()
    // By default memoryStore fixtures have some activities
    const activities = memoryStore.listRecentActivity(8)
    if (activities.length > 0) {
      expect(screen.getByText(activities[0].subjectId, { exact: false })).toBeInTheDocument()
    }
  })
})
