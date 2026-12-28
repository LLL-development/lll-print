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
 *
 * <p>Its last step is the hand over: sent out or collected. It can be
 * cancelled, and the customer follows it through its tracking link.
 */
@Entity
@Table(name = "job")
public class Job {

	public static final String ACTIVE = "active";

	public static final String CANCELLED = "cancelled";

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

	/** No longer written or read: the delivery address belongs to the order now (V13). */
	@Column(name = "customer_address", length = 500)
	private String customerAddress;

	@Column(name = "due_date", nullable = false)
	private LocalDate dueDate;

	@Column(name = "notes", length = 2000)
	private String notes;

	@Column(name = "state", nullable = false, length = 20)
	private String state = ACTIVE;

	/** The customer's tracking link (SEC-5). */
	@Column(name = "public_token", nullable = false, length = 64, updatable = false)
	private String publicToken;

	/** How the shop plans to hand it over, chosen in Edit job. */
	@Column(name = "handover_plan", length = 20)
	private String handoverPlan;

	@Column(name = "handed_over_how", length = 20)
	private String handedOverHow;

	@Column(name = "handed_over_via", length = 40)
	private String handedOverVia;

	@Column(name = "tracking_number", length = 80)
	private String trackingNumber;

	/** Where a courier takes it: copied from the quotation, changed in Edit job or at Sent out. */
	@Column(name = "delivery_address", length = 500)
	private String deliveryAddress;

	@Column(name = "handed_over_at")
	private Instant handedOverAt;

	@Column(name = "handed_over_by")
	private Long handedOverBy;

	@Column(name = "cancelled_at")
	private Instant cancelledAt;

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
		this.publicToken = TrackingLink.aLinkNobodyCanGuess();
	}

	/** Confirm order: the hand over and the address chosen on the quotation. */
	public void plannedHandOver(String handoverPlan, String deliveryAddress) {
		this.handoverPlan = handoverPlan;
		this.deliveryAddress = deliveryAddress;
	}

	/** Edit job: what the shop may change once the order is confirmed. */
	public void edited(String jobTitle, LocalDate dueDate, String handoverPlan, String deliveryAddress,
			String notes) {
		this.jobTitle = jobTitle;
		this.dueDate = dueDate;
		this.handoverPlan = handoverPlan;
		this.deliveryAddress = deliveryAddress;
		this.notes = notes;
	}

	/**
	 * The last step: the order left the shop, sent out or collected. Sent out
	 * keeps the address it went to; Collected leaves the planned one alone.
	 */
	public void handedOver(String how, String via, String trackingNumber, String deliveryAddress, Instant at,
			Long by) {
		this.handedOverHow = how;
		if (deliveryAddress != null) {
			this.deliveryAddress = deliveryAddress;
		}
		this.handedOverVia = via;
		this.trackingNumber = trackingNumber;
		this.handedOverAt = at;
		this.handedOverBy = by;
	}

	/**
	 * Re-opening a stage, or Restart, takes the hand over back too. The
	 * delivery address stays: it belongs to the order, not to the hand over.
	 */
	public void notHandedOver() {
		handedOver(null, null, null, null, null, null);
	}

	public void cancelled(Instant at) {
		this.state = CANCELLED;
		this.cancelledAt = at;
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

	public String state() {
		return state;
	}

	public boolean isCancelled() {
		return CANCELLED.equals(state);
	}

	public boolean isHandedOver() {
		return handedOverAt != null;
	}

	public String publicToken() {
		return publicToken;
	}

	public String handoverPlan() {
		return handoverPlan;
	}

	public String handedOverHow() {
		return handedOverHow;
	}

	public String handedOverVia() {
		return handedOverVia;
	}

	public String deliveryAddress() {
		return deliveryAddress;
	}

	public String trackingNumber() {
		return trackingNumber;
	}

	public Instant handedOverAt() {
		return handedOverAt;
	}

	public Long handedOverBy() {
		return handedOverBy;
	}

	public Instant cancelledAt() {
		return cancelledAt;
	}

	public Instant confirmedAt() {
		return confirmedAt;
	}

	public Long confirmedBy() {
		return confirmedBy;
	}

	public Long version() {
		return version;
	}

}
