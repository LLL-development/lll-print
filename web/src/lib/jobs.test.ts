import { describe, expect, it } from 'vitest'

import {
  buttonFor,
  canHandOver,
  daysToDue,
  dueFlag,
  duration,
  jobCounts,
  needsADeadlineReminder,
  stageMoment,
} from './jobs'
import type { Job, JobStage } from './types'

const today = new Date('2026-11-23T04:00:00Z')

function stage(position: number, started: string | null, finished: string | null): JobStage {
  return { id: position, position, label: `Stage ${position}`, targetDate: null, startedAt: started,
    startedBy: null, finishedAt: finished, finishedBy: null }
}

function job(dueDate: string, extra: Partial<Job> = {}): Job {
  return {
    id: 1, number: 'Q-0007', jobTitle: 'JERSI', customerName: null, customerPhone: null, dueDate, notes: null,
    state: 'active', group: 'production', stageNow: 'Sewing', services: [], pieces: 10, orderPieces: 10,
    handoverPlan: null, handedOverHow: null, handedOverVia: null, trackingNumber: null, handedOverAt: null,
    handedOverBy: null, confirmedAt: '2026-11-01T00:00:00Z', publicToken: 't', stages: [], rows: [],
    rowsTyped: false, version: 0, ...extra,
  }
}

describe('job dates', () => {
  it('counts days in the shop, and flags late, today and soon', () => {
    expect(daysToDue(job('2026-11-21'), today)).toBe(-2)
    expect(dueFlag(job('2026-11-21'), today)).toEqual({ word: 'Late 2 days', late: true })
    expect(dueFlag(job('2026-11-23'), today)).toEqual({ word: 'Due today', late: false })
    expect(dueFlag(job('2026-11-24'), today)).toEqual({ word: 'Due in 1 day', late: false })
    expect(dueFlag(job('2026-12-20'), today)).toBeNull()
    expect(dueFlag(job('2026-11-01', { group: 'completed' }), today)).toBeNull()
  })

  it('adds up the four counts from open jobs only', () => {
    const counts = jobCounts([
      job('2026-11-21'),
      job('2026-11-23', { pieces: 35 }),
      job('2026-11-24', { pieces: 80 }),
      job('2026-11-10', { group: 'completed', pieces: 18 }),
    ], today)
    expect(counts).toEqual({ overdue: 1, today: 1, week: 1, onTrack: 2, units: 125 })
  })

  it('reminds about jobs late, due today or due tomorrow', () => {
    expect(needsADeadlineReminder(job('2026-11-24'), today)).toBe(true)
    expect(needsADeadlineReminder(job('2026-11-25'), today)).toBe(false)
    expect(needsADeadlineReminder(job('2026-11-01', { group: 'cancelled' }), today)).toBe(false)
  })
})

describe('stage buttons', () => {
  it('lets only the next stage start, and only when nothing is in progress', () => {
    const waiting = job('2026-11-30', { stages: [stage(1, 'a', 'b'), stage(2, null, null), stage(3, null, null)] })
    expect(waiting.stages.map(one => buttonFor(waiting, one))).toEqual(['reopen', 'start', 'locked'])

    const busy = job('2026-11-30', { stages: [stage(1, 'a', null), stage(2, null, null)] })
    expect(busy.stages.map(one => buttonFor(busy, one))).toEqual(['finish', 'locked'])
  })

  it('hands over only when every stage is finished', () => {
    expect(canHandOver(job('2026-11-30', { stages: [stage(1, 'a', 'b')] }))).toBe(true)
    expect(canHandOver(job('2026-11-30', { stages: [stage(1, 'a', null)] }))).toBe(false)
  })
})

describe('times', () => {
  it('writes how long a stage took', () => {
    expect(duration('2026-11-20T01:10:00Z', '2026-11-20T08:30:00Z')).toBe('7h 20m')
    expect(duration('2026-11-21T02:00:00Z', '2026-11-23T06:00:00Z')).toBe('2d 4h')
    expect(duration('2026-11-21T02:00:00Z', '2026-11-21T02:15:00Z')).toBe('15m')
  })

  it('writes a moment the way the board does', () => {
    expect(stageMoment('2026-11-20T01:10:00Z')).toBe('20 Nov, 9:10 am')
  })
})
