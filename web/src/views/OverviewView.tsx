import { useNavigate } from 'react-router-dom'
import { useSyntheticStore } from '../context/useSyntheticStore'
import { memoryStore } from '../adapters/memoryStore'
import { countJobsByStage } from '../features/jobs/domain/selectors'
import type { JobStatus } from '../features/jobs/domain/types'
import { formatMalaysiaDate } from '../lib/formatters'

export default function OverviewView() {
  const navigate = useNavigate()
  const { state, openModal } = useSyntheticStore()
  const { quotations, jobs } = state

  // Status counts from real fixture data
  const latestQuotations = quotations.filter((q) => q.isLatest)
  const draftCount = latestQuotations.filter((q) => q.status === 'draft').length
  const sentCount = latestQuotations.filter((q) => q.status === 'sent').length

  const inProductionCount = jobs.filter((j) => j.status === 'in_production').length
  const readyCount = jobs.filter((j) => j.status === 'ready_for_delivery').length

  // Production snapshot (4 stages)
  const stageCounts = countJobsByStage(jobs)

  // Recent activity from adapter
  const recentActivities = memoryStore.listRecentActivity(8)

  // Clickable navigation handlers
  const goToQuotations = () => navigate('/quotations')
  const goToJobsFiltered = (status: JobStatus) => navigate(`/jobs?status=${status}`)

  function getActivityIcon(type: string) {
    if (type === 'quotation') return '📄'
    if (type === 'job') return '🔨'
    return '📝'
  }

  return (
    <div className="overview-page">
      {/* Page heading with quick action */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">Home</p>
          <h1>Overview</h1>
          <p>Your workspace at a glance.</p>
        </div>
        <button className="primary btn" onClick={() => openModal('quote')}>
          + New quotation
        </button>
      </div>

      {/* Status counts — clickable cards */}
      <section className="overview-status-grid" aria-label="Status counts">
        <button className="status-card" onClick={goToQuotations}>
          <div className="icon-wrapper">📄</div>
          <div className="status-label">Draft Quotes</div>
          <div className="status-value">{draftCount}</div>
          <div className="status-action">→ Quotations</div>
        </button>
        <button className="status-card" onClick={goToQuotations}>
          <div className="icon-wrapper">📤</div>
          <div className="status-label">Sent Quotes</div>
          <div className="status-value">{sentCount}</div>
          <div className="status-action">→ Quotations</div>
        </button>
        <button className="status-card" onClick={() => goToJobsFiltered('in_production')}>
          <div className="icon-wrapper">🔨</div>
          <div className="status-label">In Production</div>
          <div className="status-value">{inProductionCount}</div>
          <div className="status-action">→ Jobs list</div>
        </button>
        <button className="status-card" onClick={() => goToJobsFiltered('ready_for_delivery')}>
          <div className="icon-wrapper">✅</div>
          <div className="status-label">Ready for Handover</div>
          <div className="status-value">{readyCount}</div>
          <div className="status-action">→ Jobs list</div>
        </button>
      </section>

      {/* Production snapshot */}
      <section className="overview-section" aria-label="Production snapshot">
        <div className="section-title-row">
          <h2>🏭 Production snapshot</h2>
        </div>
        <div className="snapshot-card">
          <div className="stage-bucket">
            <span className="stage-icon">📋</span>
            <span className="stage-name">Preparation</span>
            <span className="stage-count">{stageCounts.preparation}</span>
          </div>
          <div className="stage-bucket">
            <span className="stage-icon">🖨️</span>
            <span className="stage-name">Production</span>
            <span className="stage-count">{stageCounts.production}</span>
          </div>
          <div className="stage-bucket">
            <span className="stage-icon">🔍</span>
            <span className="stage-name">Quality</span>
            <span className="stage-count">{stageCounts.quality_check}</span>
          </div>
          <div className="stage-bucket">
            <span className="stage-icon">📦</span>
            <span className="stage-name">Packing</span>
            <span className="stage-count">{stageCounts.packing}</span>
          </div>
        </div>
      </section>

      {/* Recent activity feed */}
      <section className="overview-section" aria-label="Recent activity">
        <div className="section-title-row">
          <h2>📋 Recent activity</h2>
        </div>
        <div className="activity-card">
          {recentActivities.length === 0 ? (
            <div className="activity-empty">No recent activity found.</div>
          ) : (
            <ul className="activity-list">
              {recentActivities.map((entry) => (
                <li key={entry.id} className="activity-item">
                  <div className="activity-icon">
                    {getActivityIcon(entry.subjectType)}
                  </div>
                  <div className="activity-content">
                    <div className="activity-text">
                      <b>{entry.subjectId}</b> — {entry.action}
                      {entry.changedInformation ? ` (${entry.changedInformation})` : ''}
                    </div>
                    <div className="activity-time">
                      {formatMalaysiaDate(entry.occurredAt)}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
