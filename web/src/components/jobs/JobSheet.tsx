import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Printer, X } from 'lucide-react'

import { data } from '../../lib/api/source'
import { formatCalendarDate, formatMalaysiaDay } from '../../lib/dates'
import { HANDOVER_PLANS } from '../../lib/jobs'
import { formatPhone } from '../../lib/phone'
import type { Job } from '../../lib/types'
import '../../styles/production-tools.css'

/**
 * Job sheet, laid out like canvas-F JobSheet.html: one A4 page for the
 * production floor, with no prices. Print sends only the page.
 *
 * <p>"2 pages" adds every name and number, and the printer runs it onto the
 * next page; "1 page" leaves them off. Left off from the board: the Cutting
 * pattern and Collar boxes (the job does not keep them apart from its rows'
 * variant).
 */
export function JobSheet({ job, today = new Date(), onClose }: { job: Job; today?: Date; onClose: () => void }) {
  const [pages, setPages] = useState<1 | 2>(2)
  const files = useQuery({ queryKey: ['job-files', job.id], queryFn: () => data.jobFiles(job.id) })
  const mockup = files.data?.find(file => file.kind === 'mockup')
  const printFile = files.data?.find(file => file.kind === 'print')
  const [picture, setPicture] = useState<string | null>(null)

  useEffect(() => {
    if (mockup === undefined) {
      return
    }
    let url: string | null = null
    let gone = false
    void data.jobFileContent(job.id, mockup.id).then(blob => {
      if (!gone) {
        url = URL.createObjectURL(blob)
        setPicture(url)
      }
    }).catch(() => setPicture(null))
    return () => {
      gone = true
      if (url !== null) {
        URL.revokeObjectURL(url)
      }
    }
  }, [job.id, mockup])

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
      }
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [onClose])

  // The size summary: one line per variant, a column per size in the order
  // the rows have them. These are pieces counted, not money.
  const summary = useMemo(() => {
    const sizes: string[] = []
    const byVariant = new Map<string, Map<string, number>>()
    for (const row of job.rows) {
      if (!sizes.includes(row.size)) {
        sizes.push(row.size)
      }
      const counts = byVariant.get(row.variant) ?? new Map<string, number>()
      counts.set(row.size, (counts.get(row.size) ?? 0) + row.quantity)
      byVariant.set(row.variant, counts)
    }
    return { sizes, variants: [...byVariant.entries()] }
  }, [job.rows])

  const roster = job.rows.filter(row => row.name !== null || row.number !== null)
  const notes = job.rowNotes ?? []
  const handOver = HANDOVER_PLANS.find(plan => plan.value === job.handoverPlan)?.label ?? 'Not chosen yet'

  return (
    <div className="js" role="dialog" aria-modal="true" aria-label={`Job sheet ${job.number}`}>
      <div className="tool">
        <div><b>Job sheet</b><span className="mono">{job.number}</span><span>{job.jobTitle}</span></div>
        <div className="tacts">
          <div className="seg" role="group" aria-label="Paper">
            <button type="button" aria-pressed={pages === 2} onClick={() => setPages(2)}>2 pages</button>
            <button type="button" aria-pressed={pages === 1} onClick={() => setPages(1)}>1 page</button>
          </div>
          <button type="button" className="go" onClick={() => window.print()}>
            <Printer size={16} strokeWidth={2} aria-hidden="true" />
            Print
          </button>
          <button type="button" className="x" title="Close" aria-label="Close" onClick={onClose}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </div>

      <article className="paper" aria-label="Job sheet page">
        <div className="ph">
          <div>
            <h1>JOB SHEET &middot; {job.number}</h1>
            <div className="sub">
              {job.jobTitle} &middot; Order confirmed {formatMalaysiaDay(job.confirmedAt)} &middot; Printed {formatMalaysiaDay(today)}
            </div>
          </div>
          <div className="r">
            <b>{job.services.join(', ')}</b>
            <span className="due">DUE {formatCalendarDate(job.dueDate).toUpperCase()}</span>
          </div>
        </div>

        <div className="boxes">
          <div className="bx">
            <span>Customer</span>
            <b>{job.customerName ?? 'No customer'}</b>
            {job.customerPhone !== null && (
              <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>{formatPhone(job.customerPhone)}</span>
            )}
          </div>
          <div className="bx">
            <span>Hand over</span>
            <b>{handOver}</b>
            {/* Where a courier takes it: the order's own delivery address. */}
            {job.handoverPlan !== 'collect' && job.deliveryAddress != null && (
              <span className="addr">{job.deliveryAddress}</span>
            )}
          </div>
          <div className="bx"><span>Material</span><b>{job.material ?? 'Not chosen'}</b></div>
          <div className="bx big"><span>Total</span><b>{job.pieces}</b></div>
        </div>

        <div className="h2">
          <span>Artwork</span>
          <span>{printFile === undefined ? 'No print file yet' : `Print file: ${printFile.fileName}`}</span>
        </div>
        <div className={picture === null ? 'art' : 'art has'}>
          {picture === null
            ? <><b>Mockup image</b><span>{mockup === undefined ? 'Add one in Artwork for this job' : 'Uploaded in Artwork for this job'}</span></>
            : <img className="mock" src={picture} alt={`Mockup for ${job.number}`} />}
        </div>

        <div className="h2"><span>Size summary</span><span>{job.pieces} pcs</span></div>
        <table>
          <thead>
            <tr>
              <th scope="col" style={{ textAlign: 'left' }}>Style</th>
              {summary.sizes.map(name => <th key={name} scope="col">{name}</th>)}
              <th scope="col">Total</th>
            </tr>
          </thead>
          <tbody>
            {summary.variants.map(([variant, counts]) => (
              <tr key={variant}>
                <th scope="row">{variant}</th>
                {summary.sizes.map(name => <td key={name}>{counts.get(name) ?? ''}</td>)}
                <td><b>{[...counts.values()].reduce((sum, count) => sum + count, 0)}</b></td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* The notes typed on the quotation's rows ("L: nama") and for production. */}
        {(notes.length > 0 || job.notes !== null) && (
          <>
            <div className="h2"><span>Notes</span><span /></div>
            <ul className="notes">
              {job.notes !== null && <li>{job.notes}</li>}
              {notes.map((note, at) => <li key={at}>{note}</li>)}
            </ul>
          </>
        )}

        {roster.length > 0 && pages === 1 && (
          <div className="h2"><span>Names and numbers</span><span>Full list on 2-page sheet</span></div>
        )}
        {roster.length > 0 && pages === 2 && (
          <>
            <div className="h2"><span>Names and numbers</span><span>Tick when done</span></div>
            <table>
              <thead>
                <tr><th scope="col">#</th><th scope="col">Size</th><th scope="col" style={{ textAlign: 'left' }}>Name</th><th scope="col">No.</th><th scope="col" className="chk">Done</th></tr>
              </thead>
              <tbody>
                {roster.map((row, at) => (
                  <tr key={at}><td>{at + 1}</td><td>{row.size}</td><td className="l">{row.name ?? ''}</td><td>{row.number ?? ''}</td><td /></tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <div className="h2"><span>Stages and checks</span><span>Sign when finished</span></div>
        <table className="sign">
          <thead>
            <tr><th scope="col" style={{ textAlign: 'left' }}>Stage</th><th scope="col">Assigned</th><th scope="col">Done by</th><th scope="col">Date</th><th scope="col" style={{ textAlign: 'left' }}>Notes / defects</th></tr>
          </thead>
          <tbody>
            {/* Filled from the stage records; a stage not finished yet stays blank to sign by hand. */}
            {job.stages.map(stage => (
              <tr key={stage.id}>
                <th scope="row">{stage.label}</th>
                <td>{stage.assignedTo ?? ''}</td>
                <td>{stage.finishedAt !== null ? stage.finishedBy ?? '' : ''}</td>
                <td>{stage.finishedAt !== null ? formatMalaysiaDay(stage.finishedAt) : ''}</td>
                <td />
              </tr>
            ))}
          </tbody>
        </table>

        <div className="foot"><span>LLL Print &middot; Internal use only, no prices</span><span>{pages === 2 && roster.length > 0 ? 'Page 1 of 2' : 'Page 1 of 1'}</span></div>
      </article>
    </div>
  )
}
