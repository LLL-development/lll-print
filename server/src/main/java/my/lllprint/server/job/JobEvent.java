package my.lllprint.server.job;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * One line of the job history: a stage finished or re-opened, the hand over
 * done or re-opened, a restart or a cancel, with who did it and when. Lines
 * are only added, never changed, so a re-open keeps the record of what was
 * done before it.
 */
@Entity
@Table(name = "job_event")
public class JobEvent {

	public static final String STAGE_FINISHED = "stage_finished";

	public static final String STAGE_REOPENED = "stage_reopened";

	public static final String SENT_OUT = "sent_out";

	public static final String COLLECTED = "collected";

	public static final String HAND_OVER_REOPENED = "hand_over_reopened";

	public static final String RESTARTED = "restarted";

	public static final String CANCELLED = "cancelled";

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "shop_id", nullable = false, updatable = false)
	private Long shopId;

	@Column(name = "job_id", nullable = false, updatable = false)
	private Long jobId;

	@Column(name = "kind", nullable = false, updatable = false, length = 30)
	private String kind;

	@Column(name = "stage_label", updatable = false, length = 200)
	private String stageLabel;

	@Column(name = "happened_at", nullable = false, updatable = false)
	private Instant happenedAt;

	@Column(name = "done_by", updatable = false)
	private Long doneBy;

	protected JobEvent() {
		// for JPA
	}

	public JobEvent(Long shopId, Long jobId, String kind, String stageLabel, Instant happenedAt, Long doneBy) {
		this.shopId = shopId;
		this.jobId = jobId;
		this.kind = kind;
		this.stageLabel = stageLabel;
		this.happenedAt = happenedAt;
		this.doneBy = doneBy;
	}

	public Long id() {
		return id;
	}

	public Long jobId() {
		return jobId;
	}

	public String kind() {
		return kind;
	}

	public String stageLabel() {
		return stageLabel;
	}

	public Instant happenedAt() {
		return happenedAt;
	}

	public Long doneBy() {
		return doneBy;
	}

}
