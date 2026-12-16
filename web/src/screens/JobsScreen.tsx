import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSubmit } from '../lib/useSubmit'
import { useNavigate } from 'react-router-dom'
import { Check, ChevronDown, Clock, Image, MessageCircle, MoreVertical, Package, Pencil, Printer } from 'lucide-react'

import { Artwork } from '../components/jobs/Artwork'
import { AssignStaff } from '../components/jobs/AssignStaff'
import { EditJob } from '../components/jobs/EditJob'
import { JobSheet } from '../components/jobs/JobSheet'
import { JobPopup } from '../components/jobs/JobPopup'
import { Confirm } from '../components/ui/Confirm'
import { PageHead } from '../components/ui/PageHead'
import { Sheet } from '../components/ui/Sheet'
import { StatCards } from '../components/ui/StatCards'
import { data } from '../lib/api/source'
import { trackingLink } from '../lib/customerLink'
import { formatCalendarDate } from '../lib/dates'
import { dueFlag, isLate, jobCounts } from '../lib/jobs'
import { trackingMessage, whatsAppWith } from '../lib/whatsApp'
import type { Job, JobGroup } from '../lib/types'
import { may, me } from '../lib/access'
import '../styles/staff.css'
import '../styles/jobs.css'

/**
 * Print Jobs, laid out like canvas-F Jobs.html.
 *
 * <p>A job is here once its order is confirmed. Pressing its title opens the
 * job popup with the stages; the pencil opens Edit job.
 *
 * <p>Each row also has the job sheet and Artwork, and its more menu has
 * Assign staff (build step 4).
 */

type Chip = 'all' | JobGroup

const chips: { value: Chip; label: string }[] = [
  { value: 'all', label: 'All Jobs' },
  { value: 'pending', label: 'Pending' },
  { value: 'production', label: 'In production' },
  { value: 'ready', label: 'Ready' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
]

type Sort = 'newest' | 'due'

/**
 * My jobs or All jobs, kept while this tab is open, so the view chosen stays
 * even when this screen is made anew (a reload, or coming back from another page).
 */
const WHOSE_KEY = 'lll-print.desk.jobs-whose'

function whoseChosen(): 'mine' | 'all' {
  try {
    return window.sessionStorage.getItem(WHOSE_KEY) === 'all' ? 'all' : 'mine'
  } catch {
    return 'mine'
  }
}

function rememberWhose(whose: 'mine' | 'all') {
  try {
    window.sessionStorage.setItem(WHOSE_KEY, whose)
  } catch {
    // Without storage the choice simply lasts until the screen is made anew.
  }
}

export default function JobsScreen({
  today = new Date(),
  openId = null,
}: {
  today?: Date
  openId?: number | null
}) {
  const goTo = useNavigate()
  const held = useQueryClient()
  const [chip, setChip] = useState<Chip>('all')
  const [looking, setLooking] = useState('')
  const [service, setService] = useState('all')
  const [customer, setCustomer] = useState('all')
  const [lateOnly, setLateOnly] = useState(false)
  const [sort, setSort] = useState<Sort>('newest')
  const [menuFor, setMenuFor] = useState<number | null>(null)
  const [editing, setEditing] = useState<number | null>(null)
  const [tool, setTool] = useState<{ what: 'sheet' | 'art' | 'assign'; id: number } | null>(null)
  const [refused, setRefused] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  // Cancel job asks first, in the app's own confirm popup (like the job popup).
  const [cancelling, setCancelling] = useState<Job | null>(null)

  const jobs = useQuery({ queryKey: ['jobs'], queryFn: () => data.jobs() })
  const every = useMemo(() => jobs.data ?? [], [jobs.data])
  // Staff start on My jobs: the jobs with a stage given to them and not yet
  // finished (StaffJobs.html). The owner sees every job.
  const myId = me()?.id
  const staffView = me()?.admin === false
  const [whose, setWhoseHere] = useState<'mine' | 'all'>(whoseChosen)
  const setWhose = (to: 'mine' | 'all') => {
    rememberWhose(to)
    setWhoseHere(to)
  }
  const mine = useMemo(() => every.filter(job => myStage(job, myId) !== null), [every, myId])
  const all = staffView && whose === 'mine' ? mine : every

  const cancel = useSubmit({
    mutationFn: (id: number) => data.cancelJob(id),
    onSuccess: async () => {
      setRefused(null)
      await held.invalidateQueries({ queryKey: ['jobs'] })
    },
    onError: (notDone: Error) => setRefused(notDone.message),
  })

  const services = useMemo(() => [...new Set(all.flatMap(job => job.services))].sort(), [all])
  const customers = useMemo(
    () => [...new Set(all.map(job => job.customerName).filter((name): name is string => name !== null))].sort(),
    [all],
  )

  // Everything but the stage chip itself, so the chip counts below can show
  // how many of each stage are left once the other filters are applied.
  const filtered = useMemo(() => {
    const wanted = looking.trim().toLowerCase()
    return all.filter(job => {
      if (service !== 'all' && !job.services.includes(service)) return false
      if (customer !== 'all' && job.customerName !== customer) return false
      if (lateOnly && !isLate(job, today)) return false
      return wanted === ''
        || [job.number, job.jobTitle, job.customerName ?? ''].join(' ').toLowerCase().includes(wanted)
    })
  }, [all, service, customer, lateOnly, looking, today])

  const showing = useMemo(() => {
    const found = chip === 'all' ? filtered : filtered.filter(job => job.group === chip)
    return sort === 'due'
      ? found.slice().sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      : found.slice().sort((a, b) => b.confirmedAt.localeCompare(a.confirmedAt))
  }, [filtered, chip, sort])

  // The numbers follow the view: on My jobs they count only the jobs given to me.
  const counts = jobCounts(all, today)
  // The pieces still to make: jobs listed now (search, filters and stage chip)
  // that are not handed over and not cancelled. Completed and Cancelled show 0.
  const toMake = showing
    .filter(job => job.group !== 'completed' && job.group !== 'cancelled')
    .reduce((sum, job) => sum + job.pieces, 0)
  // A linked job (#/jobs/52, Reminders "Open job") always opens, whichever view is chosen.
  const opened = openId === null ? undefined : every.find(job => job.id === openId)
  const edited = editing === null ? undefined : every.find(job => job.id === editing)
  const tooled = tool === null ? undefined : every.find(job => job.id === tool.id)
  const noneMine = staffView && whose === 'mine' && mine.length === 0

  return (
    <div className="pj">
      <PageHead title="Print Jobs" what="Track production progress and print schedules" />

      <StatCards
        stats={[
          { label: 'Overdue', value: String(counts.overdue), sub: 'Past wanted date', due: counts.overdue > 0 },
          { label: 'Due today', value: String(counts.today), sub: 'Must go out today' },
          { label: 'This week', value: String(counts.week), sub: 'Due in the next 7 days' },
          { label: 'On track', value: String(counts.onTrack), sub: 'Active, not late' },
        ]}
      />

      {staffView && (
        <div className="who" role="group" aria-label="Whose jobs">
          <button type="button" aria-pressed={whose === 'mine'} onClick={() => setWhose('mine')}>My jobs <span className="c">{mine.length}</span></button>
          <button type="button" aria-pressed={whose === 'all'} onClick={() => setWhose('all')}>All jobs <span className="c">{every.length}</span></button>
        </div>
      )}

      <Sheet>
        <div className="filters" aria-label="Find a job" role="search">
          <label className="search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#55555C" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
            <span className="sr">Search jobs</span>
            <input
              type="search"
              value={looking}
              onChange={event => setLooking(event.target.value)}
              placeholder="Search Job ID, Customer, or Title..."
            />
          </label>
          <label className="sel">
            <span className="sr">Type</span>
            <select value={service} onChange={event => setService(event.target.value)}>
              <option value="all">Any Type</option>
              {services.map(name => <option key={name} value={name}>{name}</option>)}
            </select>
            <ChevronDown size={14} strokeWidth={2.2} color="#18181B" aria-hidden="true" />
          </label>
          <label className="sel">
            <span className="sr">Customer</span>
            <select value={customer} onChange={event => setCustomer(event.target.value)}>
              <option value="all">All Customers</option>
              {customers.map(name => <option key={name} value={name}>{name}</option>)}
            </select>
            <ChevronDown size={14} strokeWidth={2.2} color="#18181B" aria-hidden="true" />
          </label>
          <button
            type="button"
            className="tog"
            aria-pressed={lateOnly}
            title="Show overdue jobs only"
            onClick={() => setLateOnly(on => !on)}
          >
            <i aria-hidden="true">{lateOnly && <Check size={11} strokeWidth={3} />}</i>
            Overdue only
          </button>
        </div>
      </Sheet>

      <div className="chipbar">
        <div className="chips" role="group" aria-label="Narrow by stage">
          <span className="units">
            <Package size={14} strokeWidth={2} aria-hidden="true" />
            {toMake} pcs to make
          </span>
          {chips.map(one => (
            <button
              key={one.value}
              type="button"
              className="chip"
              aria-pressed={chip === one.value}
              onClick={() => setChip(one.value)}
            >
              {one.label}
              <span className="c">
                {one.value === 'all' ? filtered.length : filtered.filter(job => job.group === one.value).length}
              </span>
            </button>
          ))}
        </div>
        <label className="sel">
          <span className="sr">Sort</span>
          <select value={sort} onChange={event => setSort(event.target.value as Sort)}>
            <option value="newest">Newest First</option>
            <option value="due">Due Date</option>
          </select>
          <ChevronDown size={14} strokeWidth={2.2} color="#18181B" aria-hidden="true" />
        </label>
      </div>

      {refused !== null && <p className="refused" role="alert">{refused}</p>}
      {copied !== null && <p className="notice" role="status">{copied}</p>}
      {jobs.isError && <p className="refused" role="alert">{(jobs.error as Error).message}</p>}

      {showing.length === 0 ? (
        <div className="empty">
          <h2>No print jobs here</h2>
          <p>{noneMine ? 'No jobs assigned to you yet.' : 'Try another search or filter. A job appears here once an order is confirmed.'}</p>
        </div>
      ) : (
        <ul className="jobs" aria-label="Jobs">
          {showing.map(job => (
            <JobCard
              key={job.id}
              job={job}
              today={today}
              menuOpen={menuFor === job.id}
              onMenu={() => setMenuFor(open => (open === job.id ? null : job.id))}
              onOpen={() => goTo(`/jobs/${job.id}`)}
              onEdit={() => setEditing(job.id)}
              onSheet={() => setTool({ what: 'sheet', id: job.id })}
              onArtwork={() => setTool({ what: 'art', id: job.id })}
              onAssign={() => {
                setMenuFor(null)
                setTool({ what: 'assign', id: job.id })
              }}
              onCancel={() => {
                setMenuFor(null)
                setCancelling(job)
              }}
              onCopyLink={() => {
                setMenuFor(null)
                const link = trackingLink(job.publicToken)
                navigator.clipboard.writeText(link).then(
                  () => setCopied(`Tracking link for ${job.number} copied.`),
                  () => setCopied(`Copy this tracking link: ${link}`),
                )
              }}
            />
          ))}
        </ul>
      )}

      {opened !== undefined && edited === undefined && (
        <JobPopup
          job={opened}
          today={today}
          onClose={() => goTo('/jobs')}
          onEdit={() => setEditing(opened.id)}
        />
      )}
      {edited !== undefined && <EditJob job={edited} onClose={() => setEditing(null)} />}
      {tooled !== undefined && tool?.what === 'sheet' && <JobSheet job={tooled} today={today} onClose={() => setTool(null)} />}
      {tooled !== undefined && tool?.what === 'art' && <Artwork job={tooled} onClose={() => setTool(null)} />}
      {tooled !== undefined && tool?.what === 'assign' && <AssignStaff job={tooled} onClose={() => setTool(null)} />}
      {cancelling !== null && (
        <Confirm
          title={`Cancel job ${cancelling.number}? It cannot be moved after this.`}
          danger
          confirmLabel="Cancel job"
          cancelLabel="Keep job"
          onCancel={() => setCancelling(null)}
          onConfirm={() => {
            const id = cancelling.id
            setCancelling(null)
            cancel.mutate(id)
          }}
        />
      )}
    </div>
  )
}

function JobCard({
  job,
  today,
  menuOpen,
  onMenu,
  onOpen,
  onEdit,
  onSheet,
  onArtwork,
  onAssign,
  onCancel,
  onCopyLink,
}: {
  job: Job
  today: Date
  menuOpen: boolean
  onMenu: () => void
  onOpen: () => void
  onEdit: () => void
  onSheet: () => void
  onArtwork: () => void
  onAssign: () => void
  onCancel: () => void
  onCopyLink: () => void
}) {
  const late = isLate(job, today)
  const done = job.group === 'completed' || job.group === 'cancelled'
  const flag = dueFlag(job, today)
  const [first, ...more] = job.services
  const canCancel = job.state === 'active' && job.handedOverAt === null && may(me(), 'print_jobs', 'delete')

  return (
    <li className={late ? 'job late' : done ? 'job done' : 'job'}>
      <div className="jmain">
        <div className="jtop">
          <span className={done ? 'badge quiet' : job.group === 'ready' ? 'badge solid' : 'badge'}>{job.stageNow}</span>
          <span className="jid">{job.number}</span>
          <span className={late ? 'dpill due' : 'dpill'}>
            <Clock size={13} strokeWidth={2.2} aria-hidden="true" />
            {formatCalendarDate(job.dueDate)}
          </span>
          {flag !== null && (
            <span className={flag.late ? 'badge due' : 'badge quiet'}>
              {flag.word}
            </span>
          )}
        </div>
        <h2 className="jt"><button type="button" onClick={onOpen}>{job.jobTitle}</button></h2>
        {me()?.admin === false && myStage(job, me()?.id) !== null ? (
          <span className="mine">Assigned to you &middot; {myStage(job, me()?.id)}</span>
        ) : assignedNow(job) !== null && (
          <span className="mine">Assigned to {assignedNow(job)}</span>
        )}
        <div className="jmeta">
          <b>{job.customerName ?? 'No customer'}</b>
          <span className="u">
            <Package size={14} strokeWidth={2} aria-hidden="true" />
            {job.pieces} pcs
          </span>
          {first !== undefined && (
            <span className="svc">
              <span className="pill">{first}</span>
              {more.length > 0 && <span className="more-svc" title={more.join(', ')}>+{more.length}</span>}
            </span>
          )}
        </div>
      </div>
      <div className="acts">
        {job.customerPhone !== null && (
          <a
            className="ibtn"
            href={whatsAppWith(job.customerPhone, trackingMessage(job.customerName, job.number, trackingLink(job.publicToken)))}
            target="_blank"
            rel="noreferrer"
            title="Send via WhatsApp"
            aria-label="Send via WhatsApp"
          >
            <MessageCircle size={18} strokeWidth={2} aria-hidden="true" />
          </a>
        )}
        {job.state === 'active' && may(me(), 'print_jobs', 'edit') && (
          <button type="button" className="ibtn" title="Edit job" aria-label="Edit job" onClick={onEdit}>
            <Pencil size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        )}
        <button type="button" className="ibtn" title="Print job sheet" aria-label="Print job sheet" onClick={onSheet}>
          <Printer size={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <button type="button" className="ibtn" title="Artwork" aria-label="Artwork" onClick={onArtwork}>
          <Image size={18} strokeWidth={2} aria-hidden="true" />
        </button>
        <span className="mwrap">
          <button
            type="button"
            className="ibtn"
            title="More actions" aria-label="More actions"
            aria-expanded={menuOpen}
            onClick={onMenu}
          >
            <MoreVertical size={18} strokeWidth={2} aria-hidden="true" />
          </button>
          {menuOpen && (
            <div className="mmenu" role="menu" aria-label="Job actions">
              <button type="button" role="menuitem" onClick={onCopyLink}>Copy tracking link</button>
              {job.state === 'active' && job.handedOverAt === null && job.stages.length > 0 && may(me(), 'print_jobs', 'edit') && (
                <button type="button" role="menuitem" onClick={onAssign}>Assign staff</button>
              )}
              {canCancel && (
                <button type="button" role="menuitem" className="warn" onClick={onCancel}>Cancel job</button>
              )}
            </div>
          )}
        </span>
      </div>
    </li>
  )
}

/** Who has the stage now (in progress, else the next one to do), or null. */
function assignedNow(job: Job): string | null {
  const now = job.stages.find(stage => stage.startedAt !== null && stage.finishedAt === null)
    ?? job.stages.find(stage => stage.finishedAt === null)
  return now?.assignedTo ?? null
}

/** The stage of this job given to this person and not yet finished, or null. */
function myStage(job: Job, myId: number | undefined): string | null {
  return job.stages.find(stage => stage.assignedToId === myId && stage.finishedAt === null)?.label ?? null
}
