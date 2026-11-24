package my.lllprint.server.job;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/**
 * One stage of a job, copied from the shop's production steps when the job is
 * made. Changing the steps later does not change an old job.
 *
 * <p>Each start and finish records when and who. Only the next stage can
 * start, and a finished stage can be re-opened ({@link JobService}).
 */
@Entity
@Table(name = "job_stage")
public class JobStage {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "shop_id", nullable = false)
	private Long shopId;

	@Column(name = "job_id", nullable = false, updatable = false)
	private Long jobId;

	@Column(name = "position", nullable = false)
	private int position;

	@Column(name = "label", nullable = false, length = 200)
	private String label;

	@Column(name = "target_date")
	private LocalDate targetDate;

	@Column(name = "started_at")
	private Instant startedAt;

	@Column(name = "started_by")
	private Long startedBy;

	@Column(name = "finished_at")
	private Instant finishedAt;

	@Column(name = "finished_by")
	private Long finishedBy;

	/** Who the stage is given to (Assign staff), or nobody. */
	@Column(name = "assigned_to")
	private Long assignedTo;

	@Version
	@Column(name = "version", nullable = false)
	private Long version;

	protected JobStage() {
		// for JPA
	}

	public JobStage(Long shopId, Long jobId, int position, String label) {
		this.shopId = shopId;
		this.jobId = jobId;
		this.position = position;
		this.label = label;
	}

	public void started(Instant at, Long by) {
		this.startedAt = at;
		this.startedBy = by;
		this.finishedAt = null;
		this.finishedBy = null;
	}

	public void finished(Instant at, Long by) {
		this.finishedAt = at;
		this.finishedBy = by;
	}

	/** Back to in progress: the start stays, the finish goes. */
	public void reopened() {
		this.finishedAt = null;
		this.finishedBy = null;
	}

	/** Back to waiting, as if it was never started. */
	public void cleared() {
		started(null, null);
	}

	public void assign(Long staffAccountId) {
		this.assignedTo = staffAccountId;
	}

	public Long assignedTo() {
		return assignedTo;
	}

	public void target(LocalDate targetDate) {
		this.targetDate = targetDate;
	}

	public boolean isStarted() {
		return startedAt != null;
	}

	public boolean isFinished() {
		return finishedAt != null;
	}

	public boolean isInProgress() {
		return isStarted() && !isFinished();
	}

	public Long id() {
		return id;
	}

	public Long jobId() {
		return jobId;
	}

	public int position() {
		return position;
	}

	public String label() {
		return label;
	}

	public LocalDate targetDate() {
		return targetDate;
	}

	public Instant startedAt() {
		return startedAt;
	}

	public Long startedBy() {
		return startedBy;
	}

	public Instant finishedAt() {
		return finishedAt;
	}

	public Long finishedBy() {
		return finishedBy;
	}

}
