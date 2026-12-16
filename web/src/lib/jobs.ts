import { shopDayPlus } from './deposit'
import type { Invoice, Job, JobEvent, JobStage } from './types'

/**
 * What Print Jobs, the Dashboard and Reminders say about a job's dates and
 * stages. One place, so the three screens can never disagree.
 *
 * <p>The stage buttons only follow the server's rules so the right button
 * shows; the server checks every press again.
 */

function dayNumber(isoDate: string): number {
  return Math.round(Date.parse(`${isoDate}T00:00:00Z`) / 86_400_000)
}

/** Whole days from today in the shop to a day. Negative has passed. */
export function daysUntil(isoDate: string, today: Date): number {
  return dayNumber(isoDate) - dayNumber(shopDayPlus(today, 0))
}

/** Whole days from today in the shop to the job's due date. Negative is late. */
export function daysToDue(job: Job, today: Date): number {
  return daysUntil(job.dueDate, today)
}

/** Money still due on an invoice due by tomorrow: the same window as job deadlines. */
export function needsAPaymentReminder(invoice: Invoice, today: Date): boolean {
  return invoice.balanceSen > 0 && daysUntil(invoice.dueDate, today) <= 1
}

/** Still being made or waiting to go out: not handed over, not cancelled. */
export function isOpen(job: Job): boolean {
  return job.group !== 'completed' && job.group !== 'cancelled'
}

export function isLate(job: Job, today: Date): boolean {
  return isOpen(job) && daysToDue(job, today) < 0
}

function days(count: number): string {
  return `${count} ${count === 1 ? 'day' : 'days'}`
}

/** The small flag beside the due date: "Late 2 days", "Due today", "Due in 1 day". */
export function dueFlag(job: Job, today: Date): { word: string; late: boolean } | null {
  if (!isOpen(job)) {
    return null
  }
  const left = daysToDue(job, today)
  if (left < 0) {
    return { word: `Late ${days(-left)}`, late: true }
  }
  if (left === 0) {
    return { word: 'Due today', late: false }
  }
  if (left <= 7) {
    return { word: `Due in ${days(left)}`, late: false }
  }
  return null
}

/** The four numbers on top of Print Jobs. Only open jobs count. */
export function jobCounts(jobs: Job[], today: Date) {
  const open = jobs.filter(isOpen)
  return {
    overdue: open.filter(job => daysToDue(job, today) < 0).length,
    today: open.filter(job => daysToDue(job, today) === 0).length,
    week: open.filter(job => daysToDue(job, today) > 0 && daysToDue(job, today) <= 7).length,
    onTrack: open.filter(job => daysToDue(job, today) >= 0).length,
  }
}

/** A job that belongs on Reminders: open, and late, due today or due tomorrow. */
export function needsADeadlineReminder(job: Job, today: Date): boolean {
  return isOpen(job) && daysToDue(job, today) <= 1
}

export type StageState = 'done' | 'doing' | 'wait'

export function stateOf(stage: JobStage): StageState {
  if (stage.finishedAt !== null) {
    return 'done'
  }
  return stage.startedAt !== null ? 'doing' : 'wait'
}

/** Which button one stage shows, by the same rules the server keeps. */
export function buttonFor(job: Job, stage: JobStage): 'start' | 'finish' | 'reopen' | 'locked' {
  const state = stateOf(stage)
  if (state === 'done') {
    return 'reopen'
  }
  if (state === 'doing') {
    return 'finish'
  }
  const moving = job.state === 'active' && job.handedOverAt === null
  const earlierDone = job.stages.every(other => other.position >= stage.position || stateOf(other) === 'done')
  const nothingInProgress = job.stages.every(other => stateOf(other) !== 'doing')
  return moving && earlierDone && nothingInProgress ? 'start' : 'locked'
}

/** The hand over can happen once every stage is finished. */
export function canHandOver(job: Job): boolean {
  return job.state === 'active' && job.handedOverAt === null && job.stages.every(stage => stateOf(stage) === 'done')
}

/** "7h 20m", "2d 4h", "15m": how long something took. */
export function duration(fromIso: string, toIso: string): string {
  const minutes = Math.max(0, Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 60_000))
  const daysPart = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const rest = minutes % 60
  if (daysPart > 0) {
    return `${daysPart}d ${hours}h`
  }
  if (hours > 0) {
    return `${hours}h ${rest}m`
  }
  return `${rest}m`
}

/** How long a stage took, or has taken so far. */
export function stageDuration(stage: JobStage, now: Date): string | null {
  if (stage.startedAt === null) {
    return null
  }
  if (stage.finishedAt === null) {
    return `${duration(stage.startedAt, now.toISOString())} (in progress)`
  }
  return duration(stage.startedAt, stage.finishedAt)
}

/** Every stage's time added up, for "Total: 2d 11h". */
export function totalDuration(job: Job, now: Date): string {
  let minutes = 0
  for (const stage of job.stages) {
    if (stage.startedAt !== null) {
      const end = stage.finishedAt ?? now.toISOString()
      minutes += Math.max(0, Math.round((Date.parse(end) - Date.parse(stage.startedAt)) / 60_000))
    }
  }
  return duration(new Date(0).toISOString(), new Date(minutes * 60_000).toISOString())
}

const moment = new Intl.DateTimeFormat('en-MY', {
  day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
  timeZone: 'Asia/Kuala_Lumpur',
})

/** "20 Nov, 9:10 am", as the job popup writes a start or a finish. */
export function stageMoment(iso: string): string {
  return moment.format(new Date(iso)).replace(/\s?(AM|PM)$/i, match => match.toLowerCase())
}

/** "Print finished", "Hand over re-opened": what one line of the job history says. */
export function historyWords(event: JobEvent): string {
  const stage = event.stage ?? 'Stage'
  switch (event.kind) {
    case 'stage_finished':
      return `${stage} finished`
    case 'stage_reopened':
      return `${stage} re-opened`
    case 'sent_out':
      return 'Sent out'
    case 'collected':
      return 'Collected'
    case 'hand_over_reopened':
      return 'Hand over re-opened'
    case 'restarted':
      return 'Restarted'
    case 'cancelled':
      return 'Job cancelled'
  }
}

/** The words for the Edit job hand over choice. Delivery is what a quotation says. */
export const HANDOVER_PLANS: { value: NonNullable<Job['handoverPlan']>; label: string }[] = [
  { value: 'collect', label: 'Collect at shop' },
  { value: 'delivery', label: 'Delivery (post / courier)' },
  { value: 'jt_express', label: 'J&T Express' },
  { value: 'lalamove', label: 'Lalamove' },
  { value: 'bus', label: 'Bus' },
  { value: 'other', label: 'Other' },
]

/** What the customer's tracking page and invoice say once the job is cancelled. */
export const CANCELLED_ORDER_NOTE = 'This order was cancelled. Contact us on WhatsApp if you have questions.'

/** A Malaysian number as WhatsApp wants it: country code, no spaces, no leading nought. */
export function whatsAppLink(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  const international = digits.startsWith('0') ? `60${digits.slice(1)}` : digits
  return `https://wa.me/${international}`
}
