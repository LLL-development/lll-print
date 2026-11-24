package my.lllprint.server.invoice;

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
 * The invoice made by Confirm order, with its own INV-xxxx number.
 *
 * <p>The total is copied from the quotation, which is frozen once sent. Whether
 * it is unpaid, part paid or paid is not stored: it is worked out from its
 * payments every time, so the two can never disagree ({@link PaidSoFar}).
 */
@Entity
@Table(name = "invoice")
public class Invoice {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "shop_id", nullable = false)
	private Long shopId;

	@Column(name = "job_id", nullable = false, updatable = false)
	private Long jobId;

	@Column(name = "number", nullable = false, length = 20, updatable = false)
	private String number;

	@Column(name = "issued_on", nullable = false)
	private LocalDate issuedOn;

	@Column(name = "grand_total_sen", nullable = false)
	private long grandTotalSen;

	@Column(name = "created_at", nullable = false, insertable = false, updatable = false)
	private Instant createdAt;

	@Column(name = "updated_at", nullable = false, insertable = false, updatable = false)
	private Instant updatedAt;

	@Version
	@Column(name = "version", nullable = false)
	private Long version;

	protected Invoice() {
		// for JPA
	}

	public Invoice(Long shopId, Long jobId, String number, LocalDate issuedOn, long grandTotalSen) {
		this.shopId = shopId;
		this.jobId = jobId;
		this.number = number;
		this.issuedOn = issuedOn;
		this.grandTotalSen = grandTotalSen;
	}

	public Long id() {
		return id;
	}

	public Long shopId() {
		return shopId;
	}

	public Long jobId() {
		return jobId;
	}

	public String number() {
		return number;
	}

	public LocalDate issuedOn() {
		return issuedOn;
	}

	public long grandTotalSen() {
		return grandTotalSen;
	}

}
