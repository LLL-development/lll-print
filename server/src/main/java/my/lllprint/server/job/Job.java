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
 * The print job, made when the shop presses Confirm order.
 *
 * <p>It keeps the quotation's own number, because one order is one Q-xxxx
 * across the quotation, the job and the reminders. The customer is copied from
 * the quotation so the job reads the same even if the customer is corrected
 * later.
 */
@Entity
@Table(name = "job")
public class Job {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "shop_id", nullable = false)
	private Long shopId;

	@Column(name = "quotation_id", nullable = false, updatable = false)
	private Long quotationId;

	@Column(name = "number", nullable = false, length = 20, updatable = false)
	private String number;

	@Column(name = "job_title", nullable = false, length = 200)
	private String jobTitle;

	@Column(name = "customer_name", length = 200)
	private String customerName;

	@Column(name = "customer_phone", length = 40)
	private String customerPhone;

	@Column(name = "due_date", nullable = false)
	private LocalDate dueDate;

	@Column(name = "notes", length = 2000)
	private String notes;

	@Column(name = "confirmed_at", nullable = false, updatable = false)
	private Instant confirmedAt;

	@Column(name = "confirmed_by", nullable = false, updatable = false)
	private Long confirmedBy;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false, insertable = false, updatable = false)
	private Instant updatedAt;

	@Version
	@Column(name = "version", nullable = false)
	private Long version;

	protected Job() {
		// for JPA
	}

	public Job(Long shopId, Long quotationId, String number, String jobTitle, String customerName,
			String customerPhone, LocalDate dueDate, String notes, Instant confirmedAt, Long confirmedBy) {
		this.shopId = shopId;
		this.quotationId = quotationId;
		this.number = number;
		this.jobTitle = jobTitle;
		this.customerName = customerName;
		this.customerPhone = customerPhone;
		this.dueDate = dueDate;
		this.notes = notes;
		this.confirmedAt = confirmedAt;
		this.confirmedBy = confirmedBy;
	}

	public Long id() {
		return id;
	}

	public Long shopId() {
		return shopId;
	}

	public Long quotationId() {
		return quotationId;
	}

	public String number() {
		return number;
	}

	public String jobTitle() {
		return jobTitle;
	}

	public String customerName() {
		return customerName;
	}

	public String customerPhone() {
		return customerPhone;
	}

	public LocalDate dueDate() {
		return dueDate;
	}

	public String notes() {
		return notes;
	}

	public Instant confirmedAt() {
		return confirmedAt;
	}

	public Long confirmedBy() {
		return confirmedBy;
	}

}
