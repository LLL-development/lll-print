import { Lock } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { mayOpen, me, PAGE_NAMES, type Page } from '../../lib/access'
import '../../styles/staff.css'

/**
 * Access denied, laid out like canvas-F AccessDenied.html: a page the
 * person's account does not have. The first button goes to a page they do
 * have, Print Jobs when they may, otherwise the Dashboard.
 */
export function AccessDenied({ page }: { page: Page | 'settings' }) {
  const goTo = useNavigate()
  const name = page === 'settings' ? 'Settings' : PAGE_NAMES[page]
  const jobs = mayOpen(me(), 'print_jobs')
  return (
    <section className="sheet den" aria-labelledby="den-t">
      <span className="dicon" aria-hidden="true"><Lock size={24} strokeWidth={2} /></span>
      <h1 id="den-t">You can&rsquo;t open this page</h1>
      <p>Your account does not have access to {name}. Ask the owner if you need it.</p>
      <div className="dacts">
        <Link to={jobs ? '/jobs' : '/'} className="primary">{jobs ? 'Go to Print Jobs' : 'Go to Dashboard'}</Link>
        <button type="button" className="obtn" onClick={() => goTo(-1)}>Go back</button>
      </div>
    </section>
  )
}
