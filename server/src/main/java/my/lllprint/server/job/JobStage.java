package my.lllprint.server.job;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * One stage of a job, copied from the shop's production steps when the job is
 * made. Changing the steps later does not change an old job.
 *
 * <p>Starting, finishing and target dates come with Print Jobs (build step 2).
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

	protected JobStage() {
		// for JPA
	}

	public JobStage(Long shopId, Long jobId, int position, String label) {
		this.shopId = shopId;
		this.jobId = jobId;
		this.position = position;
		this.label = label;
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

}
