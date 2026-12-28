package my.lllprint.server.order;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import my.lllprint.server.api.Refusal;
import my.lllprint.server.api.Refused;
import my.lllprint.server.identity.AskingAccount;
import my.lllprint.server.invoice.Invoice;
import my.lllprint.server.invoice.InvoiceRepository;
import my.lllprint.server.invoice.PaidSoFar;
import my.lllprint.server.invoice.Payment;
import my.lllprint.server.invoice.PaymentMethod;
import my.lllprint.server.invoice.PaymentRepository;
import my.lllprint.server.job.Job;
import my.lllprint.server.job.JobRepository;
import my.lllprint.server.job.JobService;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Money and the customer's links (BUILD_PLAN step 3, boards canvas-F
 * RecordPayment.html, InvoiceView.html, TrackOrder.html).
 *
 * <p>Payments are any amount, kept as a list per invoice. Whether an invoice is
 * unpaid, part paid or paid is always worked out from them ({@link PaidSoFar}).
 *
 * <p>The customer's invoice and tracking pages are opened by a link with no
 * sign in. A link reaches exactly one invoice or one job, and a dead link and
 * one that never existed are answered the same (SEC-5).
 */
@Service
public class PaymentService {

	/** The shop's own day (NFR-2.3). */
	private static final ZoneId THE_SHOPS_DAY = ZoneId.of("Asia/Kuala_Lumpur");

	/** The same amount, method and day again within this is taken as the same payment sent twice. */
	static final Duration SAME_PAYMENT_WINDOW = Duration.ofSeconds(10);

	private final InvoiceRepository invoices;

	private final PaymentRepository payments;

	private final JobRepository jobs;

	private final JobService jobService;

	private final QuotationRepository quotations;

	private final OrderService orders;

	private final ConfirmOrderService confirming;

	private final Clock clock;

	public PaymentService(InvoiceRepository invoices, PaymentRepository payments, JobRepository jobs,
			JobService jobService, QuotationRepository quotations, OrderService orders,
			ConfirmOrderService confirming, Clock clock) {
		this.invoices = invoices;
		this.payments = payments;
		this.jobs = jobs;
		this.jobService = jobService;
		this.quotations = quotations;
		this.orders = orders;
		this.confirming = confirming;
		this.clock = clock;
	}

	/** What Record payment sends. No date means today. */
	public record ToRecord(long amountSen, String method, LocalDate paidOn) {
	}

	@Transactional(readOnly = true)
	public ConfirmOrderService.InvoiceRow read(AskingAccount account, Long invoiceId) {
		return rowOf(invoices.findByIdAndShopId(invoiceId, account.shopId())
				// Another shop's invoice is answered exactly like one that does not exist (SEC-2).
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "That invoice is not in this shop.")));
	}

	/**
	 * Any amount up to the balance. An invoice already paid in full takes no
	 * more, and nothing can be paid in the future.
	 */
	@Transactional
	public ConfirmOrderService.InvoiceRow record(AskingAccount account, Long invoiceId, ToRecord asked) {
		// Locked first, so a second save of this invoice waits for this one and then
		// sees its payment (a double click must not record the money twice).
		Invoice locked = invoices.findLockedByIdAndShopId(invoiceId, account.shopId())
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "That invoice is not in this shop."));
		ConfirmOrderService.InvoiceRow before = rowOf(locked);
		long balance = before.paid().balanceSen();
		if (balance == 0) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "This invoice is already paid in full.");
		}
		if (asked.amountSen() <= 0) {
			throw new Refused(Refusal.INVALID, "Type the amount received.",
					Map.of("amountSen", "Type more than RM 0."));
		}
		if (asked.amountSen() > balance) {
			throw new Refused(Refusal.INVALID, "That is more than the balance due.",
					Map.of("amountSen", "Type the balance or less."));
		}
		PaymentMethod method = PaymentMethod.find(asked.method() == null ? "" : asked.method().strip())
				.orElseThrow(() -> new Refused(Refusal.INVALID, "Choose how it was paid.",
						Map.of("method", "Use bank_transfer, duitnow or cash.")));
		LocalDate today = LocalDate.ofInstant(clock.instant(), THE_SHOPS_DAY);
		LocalDate paidOn = asked.paidOn() == null ? today : asked.paidOn();
		if (paidOn.isAfter(today)) {
			throw new Refused(Refusal.INVALID, "A payment cannot be received in the future.",
					Map.of("paidOn", "Choose today or a day before it."));
		}

		if (payments.existsByInvoiceIdAndAmountSenAndMethodAndPaidOnAndRecordedAtAfter(invoiceId, asked.amountSen(),
				method, paidOn, clock.instant().minus(SAME_PAYMENT_WINDOW))) {
			throw new Refused(Refusal.ALREADY_DONE,
					"The same amount and method was saved a few seconds ago. If this is a separate payment, wait a moment and save again.");
		}

		payments.saveAndFlush(new Payment(account.shopId(), invoiceId, asked.amountSen(), method, paidOn,
				clock.instant(), account.accountId()));
		return read(account, invoiceId);
	}

	/** The customer's invoice: the invoice, its payments, and the quotation it was made from. */
	public record CustomerInvoice(ConfirmOrderService.InvoiceRow row, OrderService.CustomerCopy quotation) {
	}

	@Transactional(readOnly = true)
	public CustomerInvoice invoiceByPublicToken(String token) {
		Invoice invoice = invoices.findByPublicToken(token == null ? "" : token.strip())
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "This link does not open an invoice."));
		ConfirmOrderService.InvoiceRow row = rowOf(invoice);
		return new CustomerInvoice(row, theQuotationOf(row.job()));
	}

	/** The customer's tracking page: the job, and its invoice for the payment card. */
	public record Tracking(JobService.JobView job, ConfirmOrderService.InvoiceRow invoice,
			OrderService.CustomerCopy quotation, LocalDate today) {
	}

	@Transactional(readOnly = true)
	public Tracking trackingByPublicToken(String token) {
		JobService.JobView job = jobService.readByPublicToken(token);
		ConfirmOrderService.InvoiceRow invoice = invoices.findByJobId(job.job().id()).map(this::rowOf).orElse(null);
		return new Tracking(job, invoice, theQuotationOf(job.job()),
				LocalDate.ofInstant(clock.instant(), THE_SHOPS_DAY));
	}

	private ConfirmOrderService.InvoiceRow rowOf(Invoice invoice) {
		Job job = jobs.findById(invoice.jobId())
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "That invoice is not in this shop."));
		List<Payment> paid = payments.findByInvoiceIdOrderByPaidOnAscIdAsc(invoice.id());
		return confirming.rowOf(invoice, job, paid);
	}

	/**
	 * The quotation the job came from, as the customer already saw it. A
	 * confirmed quotation keeps its link, so the customer's own copy is reused
	 * rather than a second view of the same order being built.
	 */
	private OrderService.CustomerCopy theQuotationOf(Job job) {
		Quotation quotation = quotations.findById(job.quotationId())
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "This link does not open an order."));
		return orders.readByPublicToken(quotation.publicToken());
	}

}
