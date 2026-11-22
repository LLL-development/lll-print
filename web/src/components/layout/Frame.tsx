import type { ComponentType, ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import {
  BellRing,
  Building2,
  Contact,
  FileText,
  Hammer,
  LayoutDashboard,
  LogOut,
} from 'lucide-react'

import type { Account } from '../../lib/types'

/**
 * The frame every screen of the order desk sits inside.
 *
 * <p>One shape, held everywhere: the menu down the left, then the page name
 * with one line saying what the page is for, then whatever that page shows.
 * Learn it once and the screens built after this cost nothing to learn.
 *
 * <p>The destinations that are not built yet are listed and visibly greyed
 * rather than hidden, so the menu tells the truth about what the shop can do
 * today.
 */

/**
 * The menu, in the order the shop works rather than the order things were
 * finished.
 *
 * <p>It follows the reference's own order — what you see first in the morning,
 * then what you must chase, then what is being made, then the paperwork, then
 * the people — with this shop's own plain words on it. A destination with no
 * address is greyed where it belongs, so the shape of the whole thing is
 * visible from the first day instead of being hidden until it is built.
 */
const destinations: {
  name: string
  what: string
  icon: ComponentType<{ size?: number }>
  to?: string
}[] = [
  { name: 'Overview', what: 'What is waiting this morning', icon: LayoutDashboard, to: '/' },
  { name: 'Follow up', what: 'Customers who have not answered', icon: BellRing, to: '/follow-up' },
  { name: 'Jobs', what: 'Shirts being made', icon: Hammer },
  { name: 'Orders', what: 'Quotations and invoices', icon: FileText, to: '/orders' },
  { name: 'Contacts', what: 'The people the shop sells to', icon: Contact },
]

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
  return (
    <div className="shell">
      <nav className="spine" aria-label="The shop">
        <Link className="mark" to="/">
          <Building2 size={22} />
          LLL Print
        </Link>

        <ul className="spine-nav">
          {destinations.map(({ name, what, icon: Icon, to }) => (
            <li key={name}>
              {to === undefined ? (
                <span className="not-yet" title={`${what} — not built yet`}>
                  <Icon size={18} />
                  {name}
                  <span className="not-yet-mark">Soon</span>
                </span>
              ) : (
                <NavLink to={to} end>
                  <Icon size={18} />
                  {name}
                </NavLink>
              )}
            </li>
          ))}
        </ul>

      </nav>

      <div className="sheet">
        {/* Who is signed in sits across the top of the page, not in the menu. */}
        <header className="topbar">
          <div className="whoever">
            <span className="spine-badge" aria-hidden="true">
              {account.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="spine-who">
              {account.name}
              <span className="spine-role">{account.admin ? 'Admin' : 'Staff'}</span>
            </span>
          </div>
          <button type="button" className="spine-out" onClick={onSignOut} title="Sign out">
            <LogOut size={18} />
            <span className="sr-only">Sign out</span>
          </button>
        </header>
        {banner}
        <main className="sheet-main">{children}</main>
      </div>
    </div>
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
