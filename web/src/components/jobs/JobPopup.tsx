import { useEffect, useId, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useSubmit } from '../../lib/useSubmit'
import { Pencil, RotateCcw, X, XCircle } from 'lucide-react'

import { data } from '../../lib/api/source'
import { formatCalendarDate } from '../../lib/dates'
import {
  buttonFor,
  canHandOver,
  daysToDue,
  dueFlag,
  historyWords,
  stageDuration,
  stageMoment,
  stateOf,
  totalDuration,
} from '../../lib/jobs'
import type { HandOver, HandoverPlan, Invoice, Job, JobStage, SentWith } from '../../lib/types'
import { may, me, seesPrices } from '../../lib/access'
import { ringgit } from '../../lib/money'
import { RecordPayment } from '../orders/RecordPayment'
import { Confirm } from '../ui/Confirm'
import { notify } from '../../lib/notice'
import '../../styles/job-popup.css'

/**
 * The job popup, laid out like canvas-F JobJourney.html: every stage with its
 * Start, Finish or Re-open button, who did it and when, its target date, and
 * the hand over as the last step.
 *
 * <p>The buttons follow the server's rules so only the right one shows, and
 * the server checks each press again.
 */

const SENT_WITH: SentWith[] = ['J&T Express', 'Lalamove', 'Bus', 'Other']

/** The courier chosen on the order, as the Sent with choice. */
const SENT_WITH_FOR: Partial<Record<HandoverPlan, SentWith>> = {
  jt_express: 'J&T Express',
  lalamove: 'Lalamove',
  bus: 'Bus',
  other: 'Other',
}

/** "Q-0007 · Pn. Aminah · 60 pcs · Sublimation · Due 21 Nov 2026". */
function subLine(job: Job): string[] {
  return [
    job.customerName ?? 'No customer',
    `${job.pieces} pcs`,
    ...(job.services.length === 0 ? [] : [job.services.join(', ')]),
    `Due ${formatCalendarDate(job.dueDate)}`,
  ]
}

export function JobPopup({
  job,
  today = new Date(),
  onClose,
  onEdit,
}: {
  job: Job
  today?: Date
  onClose: () => void
  onEdit: () => void
}) {
  const titleId = useId()
  // Staff see the stages; only Print Jobs Edit moves them, only Delete cancels.
  const canEdit = may(me(), 'print_jobs', 'edit')
  const canDelete = may(me(), 'print_jobs', 'delete')
  const dialog = useRef<HTMLDivElement>(null)
  const held = useQueryClient()
  const [handing, setHanding] = useState(false)
  const [how, setHow] = useState<'sent_out' | 'collected'>(job.handoverPlan === 'collect' ? 'collected' : 'sent_out')
  const [via, setVia] = useState<SentWith>(
    (job.handoverPlan === null ? undefined : SENT_WITH_FOR[job.handoverPlan]) ?? 'J&T Express')
  const [tracking, setTracking] = useState('')
  // Sent out needs a delivery address: the order's own (from the quotation or Edit job), which the shop may change.
  const [address, setAddress] = useState(job.deliveryAddress ?? '')
  const [noAddress, setNoAddress] = useState(false)
  const [refused, setRefused] = useState<string | null>(null)
  // Re-open, Restart and Cancel job ask first, in the app's own confirm popup.
  const [reopening, setReopening] = useState<{ stage: JobStage } | 'hand-over' | null>(null)
  const [asking, setAsking] = useState<'restart' | 'cancel' | null>(null)
  const [paying, setPaying] = useState<Invoice | null>(null)

  useEffect(() => {
    dialog.current?.focus()
  }, [])

  const afterServer = {
    onSuccess: async (answer: Job) => {
      setRefused(null)
      held.setQueryData(['job', answer.id], answer)
      await held.invalidateQueries({ queryKey: ['jobs'] })
    },
    onError: (notDone: Error) => setRefused(notDone.message),
  }

  const move = useSubmit({
    mutationFn: ({ stage, to }: { stage: JobStage; to: 'start' | 'finish' | 'reopen' }) =>
      data.moveStage(job.id, stage.id, to),
    ...afterServer,
  })
  // A box, not a submit button: each change is sent, and the last one wins.
  const target = useMutation({
    mutationFn: ({ stage, day }: { stage: JobStage; day: string | null }) => data.targetStage(job.id, stage.id, day),
    ...afterServer,
  })
  const handOver = useSubmit({
    mutationFn: (asked: HandOver) => data.handOver(job.id, asked),
    ...afterServer,
    onSuccess: async (answer: Job) => {
      setHanding(false)
      await afterServer.onSuccess(answer)
      notify('Handed over')
    },
  })
  // Hand over with money due is blocked; Record payment opens from here.
  const canPay = job.invoiceId != null && may(me(), 'documents', 'edit') && seesPrices(me())
  const openPayment = useSubmit({
    mutationFn: () => data.invoice(job.invoiceId as number),
    onSuccess: (invoice: Invoice) => setPaying(invoice),
    onError: (notRead: Error) => setRefused(notRead.message),
  })
  const reopenHandOver = useSubmit({ mutationFn: () => data.reopenHandOver(job.id), ...afterServer })
  const restart = useSubmit({ mutationFn: () => data.restartJob(job.id), ...afterServer })
  const cancel = useSubmit({ mutationFn: () => data.cancelJob(job.id), ...afterServer })

  const busy = move.isPending || target.isPending || handOver.isPending || reopenHandOver.isPending
    || restart.isPending || cancel.isPending
  const flag = dueFlag(job, today)
  const active = job.state === 'active'
  const now = new Date()
  const handedOver = job.handedOverAt !== null
  const handReady = canHandOver(job)
  const lastNumber = job.stages.length + 1
  // Restart only means something once a stage has started.
  const anyStarted = job.stages.some(stage => stage.startedAt !== null) || handedOver
  const moneyDue = job.moneyDue === true

  return (
    <div className="nq jj">
      <div
        ref={dialog}
        className="dlg"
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
        <div className="jh">
          <div>
            <h1 id={titleId}>{job.jobTitle}</h1>
            <p className="sub">
              <span className="mono">{job.number}</span> &middot; {subLine(job).join(' · ')}
            </p>
            <div className="row">
              <span className="pill">{job.stageNow}</span>
              {flag !== null && <span className={flag.late ? 'pill late' : 'pill'}>{flag.word}</span>}
            </div>
          </div>
          <div className="jact">
            {active && canEdit && anyStarted && (
              <button
                type="button"
                className="ib"
                disabled={busy}
                onClick={() => setAsking('restart')}
              >
                <RotateCcw size={15} strokeWidth={2} aria-hidden="true" />
                Restart
              </button>
            )}
            {active && !handedOver && canDelete && (
              <button
                type="button"
                className="ib warn"
                disabled={busy}
                onClick={() => setAsking('cancel')}
              >
                <XCircle size={15} strokeWidth={2} aria-hidden="true" />
                Cancel job
              </button>
            )}
            {active && canEdit && (
              <button type="button" className="ib sq" title="Edit job" aria-label="Edit job" onClick={onEdit}>
                <Pencil size={17} strokeWidth={2} aria-hidden="true" />
              </button>
            )}
            <button type="button" className="ib sq" title="Close" aria-label="Close" onClick={onClose}>
              <X size={20} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="db">
          <div className="jbar">
            <b>Production journey</b>
            <span>Total: {totalDuration(job, now)}</span>
          </div>

          <div className="stages">
            {job.stages.map(stage => {
              const state = stateOf(stage)
              const button = active ? buttonFor(job, stage) : 'locked'
              const late = state !== 'done' && stage.targetDate !== null
                && daysToDue({ ...job, dueDate: stage.targetDate }, today) < 0
              const inputId = `${titleId}-t${stage.id}`
              return (
                <div key={stage.id} className={`stg ${state}`}>
                  <div className="stop">
                    <span className="num">{state === 'done' ? '✓' : stage.position}</span>
                    <span className="sn">{stage.label}</span>
                    {stage.assignedTo != null && (
                      <span className="asg" title="Assigned to">{stage.assignedTo}</span>
                    )}
                    {canEdit && button === 'start' && (
                      <button type="button" className="sbt go" disabled={busy} onClick={() => move.mutate({ stage, to: 'start' })}>
                        Start
                      </button>
                    )}
                    {canEdit && button === 'finish' && (
                      <button type="button" className="sbt go" disabled={busy} onClick={() => move.mutate({ stage, to: 'finish' })}>
                        Finish
                      </button>
                    )}
                    {canEdit && button === 'reopen' && active && (
                      <button type="button" className="sbt redo" disabled={busy} onClick={() => setReopening({ stage })}>
                        Re-open
                      </button>
                    )}
                    {canEdit && button === 'locked' && state === 'wait' && (
                      <button type="button" className="sbt off" disabled>Start</button>
                    )}
                  </div>
                  {stage.startedAt !== null && (
                    <div className="smeta">
                      <span>
                        Started <b>{stageMoment(stage.startedAt)}</b>
                        {stage.startedBy !== null && <span className="by">{stage.startedBy}</span>}
                      </span>
                      {stage.finishedAt !== null && (
                        <span>
                          Finished <b>{stageMoment(stage.finishedAt)}</b>
                          {stage.finishedBy !== null && <span className="by">{stage.finishedBy}</span>}
                        </span>
                      )}
                      <span className="dur">{stageDuration(stage, now)}</span>
                    </div>
                  )}
                  <div className="tgt">
                    <label htmlFor={inputId}>Target date</label>
                    <input
                      id={inputId}
                      type="date"
                      value={stage.targetDate ?? ''}
                      disabled={!active || busy || !canEdit}
                      onChange={event => target.mutate({ stage, day: event.target.value === '' ? null : event.target.value })}
                    />
                    {late && <span className="late">Late</span>}
                  </div>
                </div>
              )
            })}

            {/* The last step is always the hand over. */}
            <div className={`stg ${handedOver ? 'done' : 'wait'}`}>
              <div className="stop">
                <span className="num">{handedOver ? '✓' : lastNumber}</span>
                <span className="sn">{handedOver ? job.stageNow : 'Sent out / Collected'}</span>
                {canEdit && active && handReady && !handing && (
                  <button type="button" className="sbt go" disabled={busy} onClick={() => setHanding(true)}>
                    Hand over
                  </button>
                )}
                {canEdit && active && handedOver && (
                  <button type="button" className="sbt redo" disabled={busy} onClick={() => setReopening('hand-over')}>
                    Re-open
                  </button>
                )}
                {canEdit && active && !handedOver && !handReady && (
                  <button type="button" className="sbt off" disabled>Start</button>
                )}
              </div>
              {handing && (
                <div className="hand">
                  {moneyDue && (
                    <div className="due" role="alert">
                      <span>
                        {job.balanceSen != null
                          ? `${ringgit(job.balanceSen)} still due. Record the payment first.`
                          : 'Money is still due on this order. Record the payment first.'}
                      </span>
                      {canPay && (
                        <button type="button" className="sbt go" disabled={openPayment.isPending} onClick={() => openPayment.mutate()}>
                          Record payment
                        </button>
                      )}
                    </div>
                  )}
                  <div className="hopts" role="radiogroup" aria-label="How the order leaves">
                    <button type="button" role="radio" aria-checked={how === 'sent_out'} onClick={() => setHow('sent_out')}>
                      Sent out
                    </button>
                    <button type="button" role="radio" aria-checked={how === 'collected'} onClick={() => setHow('collected')}>
                      Collected by customer
                    </button>
                  </div>
                  {how === 'sent_out' && (
                    <div className="hrow">
                      <label className="hf">
                        <span>Sent with</span>
                        <select value={via} onChange={event => setVia(event.target.value as SentWith)}>
                          {SENT_WITH.map(choice => <option key={choice}>{choice}</option>)}
                        </select>
                      </label>
                      <label className="hf">
                        <span>Tracking no. <small>(optional)</small></span>
                        <input
                          placeholder="e.g. JT0012345678"
                          value={tracking}
                          onChange={event => setTracking(event.target.value)}
                        />
                      </label>
                    </div>
                  )}
                  {how === 'sent_out' && (
                    <label className="hf">
                      <span>Delivery address</span>
                      <textarea
                        rows={2}
                        value={address}
                        aria-invalid={noAddress}
                        onChange={event => {
                          setAddress(event.target.value)
                          setNoAddress(false)
                        }}
                      />
                    </label>
                  )}
                  {how === 'sent_out' && noAddress && (
                    <p className="refused" role="alert">Type the delivery address.</p>
                  )}
                  <div className="hbtns">
                    <button type="button" className="sbt redo" onClick={() => setHanding(false)}>Cancel</button>
                    <button
                      type="button"
                      className="sbt go"
                      disabled={busy || moneyDue}
                      onClick={() => {
                        if (how === 'collected') {
                          handOver.mutate({ how: 'collected' })
                        } else if (address.trim() === '') {
                          setNoAddress(true)
                        } else {
                          handOver.mutate({
                            how: 'sent_out',
                            via,
                            trackingNumber: tracking.trim() === '' ? null : tracking.trim(),
                            deliveryAddress: address.trim(),
                          })
                        }
                      }}
                    >
                      Confirm
                    </button>
                  </div>
                </div>
              )}
              {handedOver && job.handedOverAt !== null && (
                <div className="smeta">
                  <span>
                    Done <b>{stageMoment(job.handedOverAt)}</b>
                    {job.handedOverBy !== null && <span className="by">{job.handedOverBy}</span>}
                  </span>
                  {job.trackingNumber !== null && <span>Tracking no. <b>{job.trackingNumber}</b></span>}
                  {job.deliveryAddress != null && <span>Delivery address <b>{job.deliveryAddress}</b></span>}
                </div>
              )}
            </div>
          </div>

          {refused !== null && <p className="refused" role="alert">{refused}</p>}

          {(job.history ?? []).length > 0 && (
            <section className="hist" aria-label="Job history">
              <b>Job history</b>
              <ol>
                {(job.history ?? []).map((event, at) => (
                  <li key={at}>
                    <span className="hw">{historyWords(event)}</span>
                    <span className="hm">
                      {stageMoment(event.at)}
                      {event.by !== null && <> &middot; {event.by}</>}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
      {reopening !== null && (
        <Confirm
          title={reopening === 'hand-over'
            ? 'Re-open the hand over? The order goes back to waiting to go out.'
            : `Re-open ${reopening.stage.label}? Every later stage goes back to waiting.`}
          confirmLabel="Re-open"
          onCancel={() => setReopening(null)}
          onConfirm={() => {
            const which = reopening
            setReopening(null)
            if (which === 'hand-over') {
              reopenHandOver.mutate()
            } else {
              move.mutate({ stage: which.stage, to: 'reopen' })
            }
          }}
        />
      )}
      {asking !== null && (
        <Confirm
          title={asking === 'restart'
            ? 'Restart the job? Every stage goes back to waiting.'
            : `Cancel job ${job.number}? It cannot be moved after this.`}
          danger={asking === 'cancel'}
          confirmLabel={asking === 'restart' ? 'Restart' : 'Cancel job'}
          cancelLabel={asking === 'cancel' ? 'Keep job' : 'Cancel'}
          onCancel={() => setAsking(null)}
          onConfirm={() => {
            const which = asking
            setAsking(null)
            if (which === 'restart') {
              restart.mutate()
            } else {
              cancel.mutate()
            }
          }}
        />
      )}
      {paying !== null && <RecordPayment invoice={paying} today={today} onClose={() => setPaying(null)} />}
    </div>
  )
}
