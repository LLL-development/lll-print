import { useEffect, useMemo, useRef, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, NavLink } from 'react-router-dom'
import { Calendar, FileText, LayoutDashboard, LogOut, Menu, X } from 'lucide-react'

import { data } from '../../lib/api/source'
import { needsChasing } from '../../lib/reminders'
import type { Account } from '../../lib/types'

/**
 * The frame every signed-in screen sits inside: the dark menu on the left, the
 * colour strip and the top bar with who is signed in, then the page.
 *
 * <p>Only destinations that exist are listed. Print Jobs and Customers join the
 * menu when they are built.
 */

const destinations: {
  name: string
  icon: ComponentType<{ size?: number; strokeWidth?: number }>
  to: string
}[] = [
  { name: 'Dashboard', icon: LayoutDashboard, to: '/' },
  { name: 'Reminders', icon: Calendar, to: '/reminders' },
  { name: 'Documents', icon: FileText, to: '/orders' },
]

const cmyk = ['var(--cyan)', 'var(--magenta)', 'var(--yellow)']

/** The server stores "admin" or "staff"; the top bar shows it as a word. */
function roleWord(role: string): string {
  return role.slice(0, 1).toUpperCase() + role.slice(1)
}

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

  // The same list the Reminders screen reads, so the count matches its cards
  // (before anything is dismissed there).
  const orders = useQuery({ queryKey: ['orders'], queryFn: () => data.orders() })
  const toChase = useMemo(() => {
    const today = new Date()
    return (orders.data ?? []).filter(order => needsChasing(order, today)).length
  }, [orders.data])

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
          {destinations.map(({ name, icon: Icon, to }) => (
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

/** The avatar opens a small menu. Settings joins it when it is built. */
function UserMenu({ account, onSignOut }: { account: Account; onSignOut: () => void }) {
  const [open, setOpen] = useState(false)
  const holder = useRef<HTMLSpanElement>(null)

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
          <span>{roleWord(account.role)}</span>
        </span>
        <span className="sr">Account menu for {account.name}</span>
      </button>
      {open && (
        <div className="umenu" role="menu">
          <button type="button" role="menuitem" onClick={onSignOut}>
            <LogOut size={16} strokeWidth={2} aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </span>
  )
}

/**
 * The top of every page: where you are, what it is called, what the page is
 * for, and the buttons that act on it.
 */
export function PageHead({
  title,
  what,
  crumb,
  icon: Icon,
  actions,
}: {
  title: string
  what?: string
  crumb?: ReactNode
  icon?: ComponentType<{ size?: number }>
  actions?: ReactNode
}) {
  return (
    <header className="page-head">
      <div className="page-named">
        {Icon !== undefined && (
          <span className="page-badge" aria-hidden="true"><Icon size={22} /></span>
        )}
        <div>
          {crumb !== undefined && <p className="crumbs">{crumb}</p>}
          <h1>{title}</h1>
          {what !== undefined && <p className="page-what">{what}</p>}
        </div>
      </div>
      {actions !== undefined && <div className="page-acts">{actions}</div>}
    </header>
  )
}
