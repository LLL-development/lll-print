import { useEffect, useId, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useSubmit } from '../../lib/useSubmit'
import { ChevronDown, X } from 'lucide-react'

import { data } from '../../lib/api/source'
import { HANDOVER_PLANS } from '../../lib/jobs'
import type { HandoverPlan, Job, JobRow } from '../../lib/types'
import '../../styles/edit-job.css'

/**
 * Edit job, laid out like canvas-F EditJob.html: the title, due date, how it
 * is handed over, and the rows with each jersey's name and number.
 *
 * <p>Changing the pieces does not change the invoice. The popup says so, and
 * the shop agrees a new price with the customer first.
 */

const SIZES = ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL']

/** One row as typed: the quantity stays text while it is being typed. */
interface TypedRow {
  key: number
  variant: string
  size: string
  quantity: string
  name: string
  number: string
}

let nextKey = 1

function typedFrom(row: JobRow): TypedRow {
  return {
    key: nextKey++,
    variant: row.variant,
    size: row.size,
    quantity: String(row.quantity),
    name: row.name ?? '',
    number: row.number ?? '',
  }
}

function piecesOf(rows: TypedRow[]): number {
  return rows.reduce((sum, row) => sum + (Number.parseInt(row.quantity, 10) || 0), 0)
}

const orNull = (value: string) => (value.trim() === '' ? null : value.trim())

export function EditJob({ job, onClose }: { job: Job; onClose: () => void }) {
  const titleId = useId()
  const dialog = useRef<HTMLDivElement>(null)
  const held = useQueryClient()

  const [title, setTitle] = useState(job.jobTitle)
  const [dueDate, setDueDate] = useState(job.dueDate)
  const [plan, setPlan] = useState<HandoverPlan>(job.handoverPlan ?? 'collect')
  // A courier takes it to the order's own delivery address; self collect needs none.
  const [address, setAddress] = useState(job.deliveryAddress ?? '')
  const courier = plan !== 'collect'
  const [notes, setNotes] = useState(job.notes ?? '')
  const [rows, setRows] = useState<TypedRow[]>(() => job.rows.map(typedFrom))
  const [refused, setRefused] = useState<string | null>(null)

  useEffect(() => {
    dialog.current?.focus()
  }, [])

  const save = useSubmit({
    mutationFn: () => data.editJob(job.id, {
      jobTitle: title.trim(),
      dueDate,
      handoverPlan: plan,
      deliveryAddress: courier ? orNull(address) : null,
      notes: orNull(notes),
      rows: rows.map(row => ({
        variant: row.variant.trim(),
        size: row.size,
        quantity: Number.parseInt(row.quantity, 10) || 0,
        name: orNull(row.name),
        number: orNull(row.number),
      })),
      version: job.version,
    }),
    onSuccess: async (answer: Job) => {
      held.setQueryData(['job', answer.id], answer)
      await held.invalidateQueries({ queryKey: ['jobs'] })
      onClose()
    },
    onError: (notSaved: Error) => setRefused(notSaved.message),
  })

  const change = (key: number, patch: Partial<TypedRow>) =>
    setRows(all => all.map(row => (row.key === key ? { ...row, ...patch } : row)))

  const total = piecesOf(rows)
  const lastVariant = rows.at(-1)?.variant ?? job.rows.at(-1)?.variant ?? ''

  return (
    <div className="nq ej">
      <div
        ref={dialog}
        className="dlg lg"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            onClose()
          }
        }}
      >
        <div className="ch">
          <div>
            <h1 id={titleId}>Edit job</h1>
            <p>{job.number} &middot; {job.customerName ?? 'No customer'}</p>
          </div>
          <button type="button" className="cx" title="Close" aria-label="Close" onClick={onClose}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="cb2">
          <div className="f">
            <label className="fl" htmlFor={`${titleId}-t`}>Job title</label>
            <input id={`${titleId}-t`} className="fi" value={title} onChange={event => setTitle(event.target.value)} />
          </div>

          <div className="two">
            <div className="f">
              <label className="fl" htmlFor={`${titleId}-d`}>Due date</label>
              <input
                id={`${titleId}-d`}
                className="fi"
                type="date"
                value={dueDate}
                onChange={event => setDueDate(event.target.value)}
              />
            </div>
            <div className="f">
              <label className="fl" htmlFor={`${titleId}-h`}>Hand over</label>
              <span className="sl">
                <select
                  id={`${titleId}-h`}
                  className="fi"
                  value={plan}
                  onChange={event => setPlan(event.target.value as HandoverPlan)}
                >
                  {HANDOVER_PLANS.map(choice => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
                </select>
                <ChevronDown size={14} strokeWidth={2.2} color="#18181B" aria-hidden="true" />
              </span>
            </div>
          </div>

          {courier && (
            <div className="f">
              <label className="fl" htmlFor={`${titleId}-a`}>Delivery address</label>
              <textarea
                id={`${titleId}-a`}
                className="fi"
                placeholder="e.g. 12 Jalan Mawar, 43000 Kajang, Selangor"
                value={address}
                onChange={event => setAddress(event.target.value)}
              />
            </div>
          )}

          <div className="sect">Sizes, names and numbers</div>
          <div className="rtab">
            <div className="rh2"><span>Variant</span><span>Size</span><span>Qty</span><span>Name</span><span>No.</span><span /></div>
            {rows.map(row => (
              <div key={row.key} className="rr2">
                <input aria-label="Variant" value={row.variant} onChange={event => change(row.key, { variant: event.target.value })} />
                <select aria-label="Size" value={row.size} onChange={event => change(row.key, { size: event.target.value })}>
                  {(SIZES.includes(row.size) ? SIZES : [row.size, ...SIZES]).map(size => <option key={size}>{size}</option>)}
                </select>
                <input
                  aria-label="Quantity"
                  inputMode="numeric"
                  value={row.quantity}
                  onChange={event => change(row.key, { quantity: event.target.value })}
                />
                <input
                  aria-label="Name"
                  placeholder="Name (optional)"
                  value={row.name}
                  onChange={event => change(row.key, { name: event.target.value })}
                />
                <input
                  aria-label="Number"
                  placeholder="No."
                  value={row.number}
                  onChange={event => change(row.key, { number: event.target.value })}
                />
                <button
                  type="button"
                  className="rx"
                  title="Remove row" aria-label="Remove row"
                  onClick={() => setRows(all => all.filter(other => other.key !== row.key))}
                >
                  <X size={16} strokeWidth={2} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="addr"
            onClick={() => setRows(all => [...all, typedFrom({ variant: lastVariant, size: 'M', quantity: 1, name: null, number: null })])}
          >
            + Add row
          </button>
          <div className="tot">Total <b>{total} pcs</b> (order was {job.orderPieces} pcs)</div>
          {total !== job.orderPieces && (
            <div className="warnb"><b>Pieces changed.</b> Update the invoice price with the customer before you save.</div>
          )}

          <div className="f">
            <label className="fl" htmlFor={`${titleId}-n`}>
              Notes for production <span className="opt">(optional)</span>
            </label>
            <textarea
              id={`${titleId}-n`}
              className="fi"
              placeholder="e.g. Name on back, 8 cm high"
              value={notes}
              onChange={event => setNotes(event.target.value)}
            />
          </div>

          {refused !== null && <p className="refused" role="alert">{refused}</p>}
        </div>

        <div className="cf">
          <span className="ref">{job.number}</span>
          <div className="acts">
            <button type="button" className="ghost" onClick={onClose}>Cancel</button>
            <button
              type="button"
              className="go"
              disabled={save.isPending}
              onClick={() => {
                setRefused(null)
                save.mutate()
              }}
            >
              Save changes
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
