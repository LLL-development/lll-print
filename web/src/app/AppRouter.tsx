import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppShell from '../components/layout/AppShell'
import ContactsView from '../views/ContactsView'
import JobsView from '../views/JobsView'
import QuotationsView from '../views/QuotationsView'
import OverviewView from '../views/OverviewView'

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        {/* Overview is the new home screen */}
        <Route index element={<Navigate to="/overview" replace />} />
        <Route path="/overview" element={<OverviewView />} />
        <Route path="/contacts" element={<ContactsView />} />
        <Route path="/quotations" element={<QuotationsView />} />
        <Route path="/jobs" element={<JobsView />} />

        {/* Deferred modules — routes preserved for data integrity, redirect to overview */}
        <Route path="/billing" element={<Navigate to="/overview" replace />} />
        <Route path="/documents" element={<Navigate to="/overview" replace />} />
        <Route path="/more" element={<Navigate to="/overview" replace />} />
        <Route path="/more/contacts" element={<Navigate to="/overview" replace />} />
        <Route path="/more/inventory" element={<Navigate to="/overview" replace />} />
        <Route path="/more/stock" element={<Navigate to="/overview" replace />} />
        <Route path="/more/finance" element={<Navigate to="/overview" replace />} />
        <Route path="/more/insights" element={<Navigate to="/overview" replace />} />
        <Route path="/more/settings" element={<Navigate to="/overview" replace />} />

        {/* Legacy redirects */}
        <Route path="/dashboard" element={<Navigate to="/overview" replace />} />
        <Route path="/inventory" element={<Navigate to="/overview" replace />} />
        <Route path="/stock" element={<Navigate to="/overview" replace />} />
        <Route path="/finance" element={<Navigate to="/overview" replace />} />
        <Route path="/insights" element={<Navigate to="/overview" replace />} />
        <Route path="/settings" element={<Navigate to="/overview" replace />} />

        {/* Safe fallback */}
        <Route path="*" element={<Navigate to="/overview" replace />} />
      </Route>
    </Routes>
  )
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
