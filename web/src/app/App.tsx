import { useEffect, useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HashRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'

import { AccessDenied } from '../components/layout/AccessDenied'
import { Frame } from '../components/layout/Frame'
import { Notices } from '../components/ui/Notice'
import { mayOpen } from '../lib/access'
import { data, runningOnSampleData } from '../lib/api/source'
import type { Account } from '../lib/types'
import { session } from '../lib/session'
import CustomerQuotationScreen from '../screens/CustomerQuotationScreen'
import CustomersScreen from '../screens/CustomersScreen'
import InvoiceScreen from '../screens/InvoiceScreen'
import JobsScreen from '../screens/JobsScreen'
import TrackOrderScreen from '../screens/TrackOrderScreen'
import RemindersScreen from '../screens/RemindersScreen'
import OrderDeskScreen from '../screens/OrderDeskScreen'
import OrdersScreen from '../screens/OrdersScreen'
import OverviewScreen from '../screens/OverviewScreen'
import SettingsScreen from '../screens/SettingsScreen'
import SignInScreen from '../screens/SignInScreen'
import '../styles/app.css'
import '../styles/tokens.css'
import '../styles/ui.css'

/**
 * The order desk: the shop's own screens, talking to the real server.
 *
 * <p>Built fresh rather than grown out of the earlier prototype, which ran on
 * made-up data held in the browser.
 *
 * <p>Addresses are kept after the `#` so that the published site needs no
 * redirect rules to let somebody open a link straight to one page.
 */

const queries = new QueryClient({
  defaultOptions: {
    queries: {
      // An order's total is the server's answer, not something to keep showing
      // from memory while it may have moved on.
      staleTime: 10_000,
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
})

export default function DeskApp() {
  return (
    <QueryClientProvider client={queries}>
      <HashRouter>
        <Routes>
          {/* The customer's own page. No sign in, and nothing else reachable from it. */}
          <Route path="/q/:token" element={<CustomerPage />} />
          <Route path="/i/:token" element={<CustomerInvoicePage />} />
          <Route path="/t/:token" element={<TrackingPage />} />
          <Route path="/*" element={<TheShopsOwnScreens />} />
        </Routes>
      </HashRouter>
      <Notices />
    </QueryClientProvider>
  )
}

function CustomerPage() {
  const { token } = useParams()
  return <CustomerQuotationScreen token={token ?? ''} />
}

function CustomerInvoicePage() {
  const { token } = useParams()
  return <InvoiceScreen token={token ?? ''} />
}

function TrackingPage() {
  const { token } = useParams()
  return <TrackOrderScreen token={token ?? ''} />
}

function TheShopsOwnScreens() {
  const [account, setAccount] = useState<Account | null>(() => session.account())

  // Every tab of this browser shares one sign in. When another tab signs out
  // (or someone else signs in there), this tab follows: the cached data is
  // dropped so nothing from the last person is left on screen.
  useEffect(() => session.onChange(() => {
    queries.clear()
    setAccount(session.token() === null ? null : session.account())
  }), [])

  if (account === null) {
    return <SignInScreen onSignedIn={setAccount} />
  }

  async function signOut() {
    try {
      await data.signOut()
    }
    catch {
      // Even if the server cannot be reached, this browser stops holding it.
    }
    session.ended()
    // Every screen's cached data (Reminders, Orders, Invoices, ...) is keyed
    // by name only, not by account, so the next person signing in on this
    // same tab must not still see what was cached for whoever just left.
    queries.clear()
    setAccount(null)
  }

  return (
    <Frame
      account={account}
      onSignOut={() => void signOut()}
      banner={runningOnSampleData ? <SampleNotice /> : undefined}
    >
      <Routes>
        {/* Signing in lands on Overview, which is the top of the menu and the
            screen the shop opens in the morning. The orders list used to be
            here only because it was the one screen that existed. */}
        <Route path="/" element={<OverviewScreen />} />
        <Route path="/reminders" element={mayOpen(account, 'reminders') ? <RemindersScreen /> : <AccessDenied page="reminders" />} />
        <Route path="/follow-up" element={<Navigate to="/reminders" replace />} />
        <Route path="/orders" element={mayOpen(account, 'documents') ? <OrdersScreen /> : <AccessDenied page="documents" />} />
        {/* The order opens as a panel over the list, with the list still
            behind it, so closing it puts you back where you were. The address
            still names the order, so a link straight to one still works. */}
        <Route
          path="/orders/:id"
          element={mayOpen(account, 'documents') ? <><OrdersScreen /><OrderPage /></> : <AccessDenied page="documents" />}
        />
        <Route path="/customers" element={mayOpen(account, 'customers') ? <CustomersScreen /> : <AccessDenied page="customers" />} />
        {/* Settings is the owner's alone; the server refuses anybody else too. */}
        <Route path="/settings" element={account.admin ? <SettingsScreen /> : <AccessDenied page="settings" />} />
        {/* The job opens as a popup over the list, like an order does. The list
            and the popup are one route, so opening and closing a job keeps the
            same Print Jobs screen, with its search and filters. */}
        <Route path="/jobs/:id?" element={mayOpen(account, 'print_jobs') ? <JobPage /> : <AccessDenied page="print_jobs" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Frame>
  )
}

function OrderPage() {
  const { id } = useParams()
  // New Quote opens /orders/new, which has nothing on the server until it is saved.
  if (id === 'new') {
    return <OrderDeskScreen orderId="new" />
  }
  const orderId = Number(id)
  if (!Number.isFinite(orderId)) {
    return <Navigate to="/" replace />
  }
  return <OrderDeskScreen orderId={orderId} />
}

function JobPage() {
  const { id } = useParams()
  if (id === undefined) {
    return <JobsScreen />
  }
  const jobId = Number(id)
  if (!Number.isFinite(jobId)) {
    return <Navigate to="/jobs" replace />
  }
  return <JobsScreen openId={jobId} />
}

function SampleNotice() {
  return (
    <p className="notice notice-sample">
      <strong>Sample data</strong> No server is connected, so this shows a made-up order and
      nothing can be saved. The real order desk runs against the shop&rsquo;s own server.
    </p>
  )
}
