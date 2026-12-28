import { useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Calendar, FileText, LayoutDashboard, LogOut, Menu, Printer, Settings, Users, X } from 'lucide-react'

import { data } from '../../lib/api/source'
import { useDismissed } from '../../lib/dismissed'
import { needsADeadlineReminder, needsAPaymentReminder } from '../../lib/jobs'
import { needsChasing } from '../../lib/reminders'
import { mayOpen, roleWord, seesPrices, type Page } from '../../lib/access'
import type { Account } from '../../lib/types'

/**
 * The frame every signed-in screen sits inside: the dark menu on the left, the
 * colour strip and the top bar with who is signed in, then the page.
 *
 * <p>Only destinations that exist are listed.
 */

const destinations: {
  name: string
  icon: ComponentType<{ size?: number; strokeWidth?: number }>
  to: string
  /** The grid's page; the Dashboard has none, everybody sees it. */
  page?: Page
}[] = [
  { name: 'Dashboard', icon: LayoutDashboard, to: '/' },
  { name: 'Reminders', icon: Calendar, to: '/reminders', page: 'reminders' },
  { name: 'Print Jobs', icon: Printer, to: '/jobs', page: 'print_jobs' },
  { name: 'Documents', icon: FileText, to: '/orders', page: 'documents' },
  { name: 'Customers', icon: Users, to: '/customers', page: 'customers' },
]

const cmyk = ['var(--cyan)', 'var(--magenta)', 'var(--yellow)']


export function Frame({
  account,
  onSignOut,
  banner,
  children,
}: {
  account: Account
  onSignOut: () => void
  banner?: ReactNode
  children: ReactNode
}) {
  const [menuOpen, setMenuOpen] = useState(false)

  // The same list and dismissals the Reminders screen reads, so the count
  // always matches the cards it shows.
  // Only what this person may read; the count is of the cards Reminders shows them.
  const reminders = mayOpen(account, 'reminders')
  const orders = useQuery({ queryKey: ['orders'], queryFn: () => data.orders(), enabled: reminders })
  const jobs = useQuery({ queryKey: ['jobs'], queryFn: () => data.jobs() })
  const invoices = useQuery({
    queryKey: ['invoices'],
    queryFn: () => data.invoices(),
    enabled: reminders && seesPrices(account),
  })
  const dismissed = useDismissed()
  const toChase = useMemo(() => {
    const today = new Date()
    const quotes = (orders.data ?? [])
      .filter(order => needsChasing(order, today) && !dismissed.includes(`q${order.id}`))
      .length
    const deadlines = (jobs.data ?? [])
      .filter(job => needsADeadlineReminder(job, today) && !dismissed.includes(`j${job.id}`))
      .length
    const unpaid = (invoices.data ?? [])
      .filter(invoice => needsAPaymentReminder(invoice, today) && !dismissed.includes(`i${invoice.id}`))
      .length
    return quotes + deadlines + unpaid
  }, [orders.data, jobs.data, invoices.data, dismissed])

  return (
    <div className="root">
      <nav id="frame-menu" className={menuOpen ? 'side open' : 'side'} aria-label="The shop">
        <Link className="brand" to="/">
          <div className="word">LLL Print</div>
          <div className="bsub">Order desk</div>
          <div className="cmyk" aria-hidden="true">
            {[...cmyk, 'var(--white)'].map(colour => <i key={colour} style={{ background: colour }} />)}
          </div>
        </Link>
        <div className="menu">
          {destinations.filter(one => one.page === undefined || mayOpen(account, one.page)).map(({ name, icon: Icon, to }) => (
            <NavLink
              key={name}
              to={to}
              end={to === '/'}
              className={({ isActive }) => (isActive ? 'item on' : 'item')}
              onClick={() => setMenuOpen(false)}
            >
              <Icon size={20} strokeWidth={1.9} />
              {name}
              {to === '/reminders' && toChase > 0 && (
                <span className="num" aria-label={`${toChase} to chase`}>{toChase}</span>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="body">
        <div className="reg" aria-hidden="true">
          {[...cmyk, 'var(--ink-900)'].map(colour => <i key={colour} style={{ background: colour }} />)}
        </div>
        <header className="top">
          <button
            type="button"
            className="burger"
            aria-expanded={menuOpen}
            aria-controls="frame-menu"
            aria-label="Menu"
            onClick={() => setMenuOpen(open => !open)}
          >
            {menuOpen ? <X size={22} strokeWidth={2} /> : <Menu size={22} strokeWidth={2} />}
          </button>
          <span className="mword">LLL Print</span>
          <UserMenu account={account} onSignOut={onSignOut} />
        </header>
        {banner}
        <main className="page">{children}</main>
      </div>
    </div>
  )
}

/** The avatar opens a small menu: Settings for the owner, and Sign out. */
function UserMenu({ account, onSignOut }: { account: Account; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const holder = useRef<HTMLSpanElement>(null)
  const goTo = useNavigate()

  useEffect(() => {
    if (!open) {
      return
    }
    function closeOutside(event: MouseEvent) {
      if (!holder.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', closeOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return (
    <span className="user" ref={holder}>
      <button type="button" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(o => !o)}>
        <span className="ava" aria-hidden="true">{account.name.slice(0, 1).toUpperCase()}</span>
        <span className="uname">
          <b>{account.name}</b>
          <span>{roleWord(account)}</span>
        </span>
        <span className="sr">Account menu for {account.name}</span>
      </button>
      {open && (
        <div className="umenu" role="menu">
          {account.admin && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                goTo('/settings')
              }}
            >
              <Settings size={16} strokeWidth={2} aria-hidden="true" />
              Settings
            </button>
          )}
          <button type="button" role="menuitem" onClick={onSignOut}>
            <LogOut size={16} strokeWidth={2} aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </span>
  )
}
