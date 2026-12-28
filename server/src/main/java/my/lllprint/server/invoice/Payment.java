package my.lllprint.server.invoice;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Money received against an invoice. Any amount, kept as a list. */
@Entity
@Table(name = "payment")
public class Payment {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "shop_id", nullable = false)
	private Long shopId;

	@Column(name = "invoice_id", nullable = false, updatable = false)
	private Long invoiceId;

	@Column(name = "amount_sen", nullable = false)
	private long amountSen;

	@Column(name = "method", nullable = false, length = 20)
	private PaymentMethod method;

	@Column(name = "paid_on", nullable = false)
	private LocalDate paidOn;

	@Column(name = "recorded_at", nullable = false, updatable = false)
	private Instant recordedAt;

	@Column(name = "recorded_by", nullable = false, updatable = false)
	private Long recordedBy;

	protected Payment() {
		// for JPA
	}

	public Payment(Long shopId, Long invoiceId, long amountSen, PaymentMethod method, LocalDate paidOn,
			Instant recordedAt, Long recordedBy) {
		this.shopId = shopId;
		this.invoiceId = invoiceId;
		this.amountSen = amountSen;
		this.method = method;
		this.paidOn = paidOn;
		this.recordedAt = recordedAt;
		this.recordedBy = recordedBy;
	}

	public Long id() {
		return id;
	}

	public Long invoiceId() {
		return invoiceId;
	}

	public long amountSen() {
		return amountSen;
	}

	public PaymentMethod method() {
		return method;
	}

	public LocalDate paidOn() {
		return paidOn;
	}

	public Instant recordedAt() {
		return recordedAt;
	}

}
