import { useEffect, useId, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSubmit } from '../../lib/useSubmit'
import { ChevronDown, X } from 'lucide-react'

import { data } from '../../lib/api/source'
import type { Job } from '../../lib/types'
import { notify } from '../../lib/notice'
import '../../styles/confirm-order.css'

/**
 * Assign staff, laid out like canvas-F AssignStaff.html: pick a stage (or the
 * whole job, every stage not yet finished) and a person.
 */

const WHOLE = 'whole'

export function AssignStaff({ job, onClose }: { job: Job; onClose: () => void }) {
  const titleId = useId()
  const dialog = useRef<HTMLDivElement>(null)
  const held = useQueryClient()
  const people = useQuery({ queryKey: ['staff-choices'], queryFn: () => data.staffChoices() })

  const now = job.stages.find(stage => stage.startedAt !== null && stage.finishedAt === null)
    ?? job.stages.find(stage => stage.finishedAt === null)
  const [stage, setStage] = useState<string>(now === undefined ? WHOLE : String(now.id))
  const [who, setWho] = useState<string>('')
  const [refused, setRefused] = useState<string | null>(null)

  useEffect(() => {
    dialog.current?.focus()
  }, [])

  const chosenStage = job.stages.find(one => String(one.id) === stage)
  const chosenWho = who !== '' ? who : String(people.data?.[0]?.id ?? '')

  const assign = useSubmit({
    mutationFn: () => data.assignStaff(job.id, chosenStage?.id ?? null, chosenWho === '' ? null : Number(chosenWho)),
    onSuccess: answer => {
      const name = people.data?.find(person => String(person.id) === chosenWho)?.name
      notify(name === undefined ? 'Assigned' : `Assigned to ${name}`)
      held.setQueryData(['job', job.id], answer)
      void held.invalidateQueries({ queryKey: ['jobs'] })
      void held.invalidateQueries({ queryKey: ['staff-choices'] })
      onClose()
    },
    onError: (notAssigned: Error) => setRefused(notAssigned.message),
  })

  return (
    <div className="nq co">
      <div
        ref={dialog}
        className="dlg sm"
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
            <h1 id={titleId}>Assign staff</h1>
            <p>{job.number} &middot; {job.jobTitle}</p>
          </div>
          <button type="button" className="cx" title="Close" aria-label="Close" onClick={onClose}>
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="cb2">
          <div className="f">
            <label className="fl" htmlFor={`${titleId}-st`}>Stage</label>
            <span className="sl">
              <select id={`${titleId}-st`} className="fi" value={stage} onChange={event => setStage(event.target.value)}>
                {job.stages.map(one => (
                  <option key={one.id} value={one.id}>{one.label}{one.id === now?.id ? ' (now)' : ''}</option>
                ))}
                <option value={WHOLE}>Whole job</option>
              </select>
              <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          <div className="f">
            <label className="fl" htmlFor={`${titleId}-who`}>Staff</label>
            <span className="sl">
              <select id={`${titleId}-who`} className="fi" value={chosenWho} onChange={event => setWho(event.target.value)}>
                {(people.data ?? []).map(person => (
                  <option key={person.id} value={person.id}>
                    {person.name} ({person.role === 'admin' ? 'Admin' : person.openJobs === 1 ? '1 job open' : `${person.openJobs} jobs open`})
                  </option>
                ))}
              </select>
              <ChevronDown size={16} strokeWidth={2} aria-hidden="true" />
            </span>
          </div>
          {chosenStage !== undefined && (
            <dl className="sum">
              <dt>{chosenStage.id === now?.id ? `Now on ${chosenStage.label}` : chosenStage.label}</dt>
              <dd>{chosenStage.assignedTo ?? 'Not assigned'}</dd>
            </dl>
          )}
          {refused !== null && <p className="fl" role="alert" style={{ color: 'var(--alert)' }}>{refused}</p>}
        </div>

        <div className="cf">
          <span className="ref">{job.number}</span>
          <div className="acts">
            <button type="button" className="ghost" onClick={onClose}>Cancel</button>
            <button type="button" className="go" disabled={assign.isPending || chosenWho === ''} onClick={() => assign.mutate()}>Assign</button>
          </div>
        </div>
      </div>
    </div>
  )
}
