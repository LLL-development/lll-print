import { useEffect, useRef, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Calendar, FileText, LayoutDashboard, LogOut, Menu, X } from 'lucide-react'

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

/**
 * The row of numbers above a list. Each one says what it counts in words, so
 * a number is never left to explain itself.
 */
export function Counters({ children }: { children: ReactNode }) {
  return <ul className="counters">{children}</ul>
}

export function Counter({
  figure,
  what,
  ink,
  icon: Icon,
}: {
  figure: string
  what: string
  ink: string
  icon: ComponentType<{ size?: number }>
}) {
  return (
    <li className={`counter counter-${ink}`}>
      <span className="counter-mark" aria-hidden="true"><Icon size={18} /></span>
      <span>
        {/* The words first, then the figure, which is the order the reference
            reads in: a card says what it is before it says how many. */}
        <span className="counter-what">{what}</span>
        <span className="counter-figure">{figure}</span>
      </span>
    </li>
  )
}

/**
 * The row of numbers above a list of things needing attention.
 *
 * <p>Laid out the other way round from {@link Counters}: the figure sits on
 * the left in a coloured circle, with the kind of alert and what it means
 * beside it. That is how the reference separates a page you act on from a page
 * you read.
 */
export function Alerts({ children }: { children: ReactNode }) {
  return <ul className="alerts">{children}</ul>
}

export function Alert({
  figure,
  kind,
  means,
  ink,
}: {
  figure: number
  kind: string
  means: string
  ink: string
}) {
  return (
    <li className={`alert alert-${ink}`}>
      <span className="alert-figure">{figure}</span>
      <span>
        <span className="alert-kind">{kind}</span>
        <span className="alert-means">{means}</span>
      </span>
    </li>
  )
}

/**
 * The chips under the numbers. Tapping one narrows the list beneath, which is
 * the whole reason they are here rather than being another row of figures.
 */
export function Chips({ children }: { children: ReactNode }) {
  return <div className="chips" role="group" aria-label="Narrow the list">{children}</div>
}

export function Chip({
  label,
  count,
  chosen,
  onChoose,
}: {
  label: string
  count: number
  chosen: boolean
  onChoose: () => void
}) {
  return (
    <button
      type="button"
      className={chosen ? 'chip chip-chosen' : 'chip'}
      aria-pressed={chosen}
      onClick={onChoose}
    >
      {label}
      <span className="chip-count">{count}</span>
    </button>
  )
}
