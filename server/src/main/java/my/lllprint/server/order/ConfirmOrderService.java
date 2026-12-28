package my.lllprint.server.order;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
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
import my.lllprint.server.job.JobStage;
import my.lllprint.server.job.JobStageRepository;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Confirm order: the customer agreed on WhatsApp, and the shop records the
 * deposit and sends the order to Print Jobs (BUILD_PLAN step 1).
 *
 * <p>One press makes the job with its stages, the invoice, and the first
 * payment, all in one transaction: either all of them exist afterwards or none
 * do. The quotation becomes converted, so the same order cannot be confirmed a
 * second time.
 *
 * <p>Nothing the browser sends about the total is believed. The invoice total
 * is the quotation's own, which is frozen once sent.
 */
@Service
public class ConfirmOrderService {

	private static final String INVOICE = "invoice";

	/** The shop's own day (NFR-2.3). */
	private static final ZoneId THE_SHOPS_DAY = ZoneId.of("Asia/Kuala_Lumpur");

	private final QuotationRepository quotations;

	private final QuotationSpecificationRepository specifications;

	private final DocumentNumberRepository numbers;

	private final JobRepository jobs;

	private final JobStageRepository stages;

	private final InvoiceRepository invoices;

	private final PaymentRepository payments;

	private final JdbcClient database;

	private final Clock clock;

	public ConfirmOrderService(QuotationRepository quotations, QuotationSpecificationRepository specifications,
			DocumentNumberRepository numbers, JobRepository jobs, JobStageRepository stages,
			InvoiceRepository invoices, PaymentRepository payments, JdbcClient database, Clock clock) {
		this.quotations = quotations;
		this.specifications = specifications;
		this.numbers = numbers;
		this.jobs = jobs;
		this.stages = stages;
		this.invoices = invoices;
		this.payments = payments;
		this.database = database;
		this.clock = clock;
	}

	/**
	 * What the Confirm order popup sends. The deposit may be zero (pay later).
	 * The delivery address is asked for only when the sent quotation has a
	 * courier but no address yet.
	 */
	public record ToConfirm(long depositSen, String method, LocalDate paidOn, LocalDate dueDate, String notes,
			String deliveryAddress) {
	}

	/** What was made. */
	public record Confirmed(Job job, List<JobStage> stages, Invoice invoice, List<Payment> payments,
			PaidSoFar paid) {
	}

	/**
	 * Only a sent quotation can be confirmed. One past its validity date still
	 * can, because the customer may agree late. A draft cannot, and nor can one
	 * already confirmed or cancelled.
	 */
	@Transactional
	public Confirmed confirm(AskingAccount account, Long quotationId, ToConfirm asked) {
		Quotation quotation = quotations.findByIdAndShopId(quotationId, account.shopId())
				// Another shop's order is answered exactly like one that does not
				// exist, so nothing is revealed (SEC-2).
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "That order is not in this shop."));

		if (quotation.state() == QuotationState.CONVERTED || jobs.findByQuotationId(quotation.id()).isPresent()) {
			throw new Refused(Refusal.ALREADY_DONE, "This order has already been confirmed.");
		}
		if (!quotation.isSent()) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, quotation.isDraft()
					? "Send this quotation to the customer before confirming the order."
					: "This quotation was cancelled, so it cannot be confirmed.");
		}

		long totalSen = quotation.grandTotalSen();
		PaymentMethod method = methodOf(asked.method());
		LocalDate today = today();
		LocalDate paidOn = asked.paidOn() == null ? today : asked.paidOn();
		checkTheDeposit(asked.depositSen(), totalSen, paidOn, today);
		checkTheDueDate(asked.dueDate(), today);
		if (quotation.needsADeliveryAddress() && quotation.deliveryAddress() == null) {
			String given = tidy(asked.deliveryAddress());
			if (given == null) {
				throw new Refused(Refusal.INVALID, "Type the delivery address.",
						Map.of("deliveryAddress", "A courier order needs a delivery address."));
			}
			quotation.deliveryAddressGivenAtConfirm(given);
		}

		var now = clock.instant();
		quotation.confirmed(now);
		quotations.flush();

		// The hand over and the address belong to the order, so the job takes
		// them from the quotation (not from the customer's record).
		Job job = new Job(account.shopId(), quotation.id(), quotation.number(),
				quotation.jobTitle(), quotation.customerName(), quotation.customerPhone(), asked.dueDate(),
				tidy(asked.notes()), now, account.accountId());
		job.plannedHandOver(quotation.handOver(), quotation.needsADeliveryAddress() ? quotation.deliveryAddress() : null);
		jobs.saveAndFlush(job);

		List<JobStage> copied = copyTheStages(account, job, printingMethodOf(quotation));

		Invoice invoice = invoices.saveAndFlush(
				new Invoice(account.shopId(), job.id(), nextInvoiceNumber(account), today, totalSen));

		List<Payment> made = new ArrayList<>();
		if (asked.depositSen() > 0) {
			made.add(payments.saveAndFlush(new Payment(account.shopId(), invoice.id(), asked.depositSen(), method,
					paidOn, now, account.accountId())));
		}

		return new Confirmed(job, copied, invoice, made, new PaidSoFar(totalSen, asked.depositSen()));
	}

	/** One invoice in the Documents list, with what it is for, its payments and how much is paid. */
	public record InvoiceRow(Invoice invoice, Job job, String quotationNumber, List<String> services,
			PaidSoFar paid, List<Payment> payments) {

		/**
		 * The deposit is the payment Confirm order recorded, at the very moment the job was made.
		 * Only the first such payment counts, so a later payment recorded within the same
		 * instant is never mistaken for the deposit.
		 */
		public boolean isDeposit(Payment payment) {
			return payment.recordedAt().equals(job.confirmedAt()) && payments.stream()
					.filter(each -> each.recordedAt().equals(job.confirmedAt()))
					.map(Payment::id).min(Long::compare)
					.map(first -> first.equals(payment.id())).orElse(false);
		}

	}

	@Transactional(readOnly = true)
	public List<InvoiceRow> invoices(AskingAccount account) {
		List<Invoice> found = invoices.findByShopIdOrderByIdDesc(account.shopId());
		if (found.isEmpty()) {
			return List.of();
		}

		Map<Long, Job> jobsById = new HashMap<>();
		for (Job job : jobs.findByShopIdAndIdIn(account.shopId(), found.stream().map(Invoice::jobId).toList())) {
			jobsById.put(job.id(), job);
		}

		Map<Long, List<Payment>> paymentsByInvoice = new HashMap<>();
		for (Payment payment : payments.findByInvoiceIdIn(found.stream().map(Invoice::id).toList())) {
			paymentsByInvoice.computeIfAbsent(payment.invoiceId(), id -> new ArrayList<>()).add(payment);
		}

		List<InvoiceRow> rows = new ArrayList<>();
		for (Invoice invoice : found) {
			rows.add(rowOf(invoice, jobsById.get(invoice.jobId()),
					paymentsByInvoice.getOrDefault(invoice.id(), List.of())));
		}
		return rows;
	}

	/** One invoice with its job and payments, oldest payment first. */
	public InvoiceRow rowOf(Invoice invoice, Job job, List<Payment> paid) {
		List<Payment> inOrder = paid.stream()
				.sorted(Comparator.comparing(Payment::paidOn).thenComparing(Payment::id))
				.toList();
		List<String> services = specifications.findByQuotationIdOrderBySortOrderAscIdAsc(job.quotationId())
				.stream()
				.filter(saved -> saved.kind() == OrderToPrice.SpecificationKind.PRINTING_METHOD)
				.map(QuotationSpecification::name)
				.toList();
		long paidSen = inOrder.stream().mapToLong(Payment::amountSen).sum();
		return new InvoiceRow(invoice, job, job.number(), services, new PaidSoFar(invoice.grandTotalSen(), paidSen),
				inOrder);
	}

	private static void checkTheDeposit(long depositSen, long totalSen, LocalDate paidOn, LocalDate today) {
		if (depositSen < 0) {
			throw new Refused(Refusal.INVALID, "The deposit cannot be below zero.",
					Map.of("depositSen", "Type RM 0 or more."));
		}
		if (depositSen > totalSen) {
			throw new Refused(Refusal.INVALID, "The deposit is more than the quotation total.",
					Map.of("depositSen", "Type the quotation total or less."));
		}
		if (paidOn.isAfter(today)) {
			throw new Refused(Refusal.INVALID, "The deposit cannot be paid in the future.",
					Map.of("paidOn", "Choose today or a day before it."));
		}
	}

	private static void checkTheDueDate(LocalDate dueDate, LocalDate today) {
		if (dueDate == null) {
			throw new Refused(Refusal.INVALID, "Choose the due date.", Map.of("dueDate", "Choose the due date."));
		}
		if (dueDate.isBefore(today)) {
			throw new Refused(Refusal.INVALID, "That date has already passed.",
					Map.of("dueDate", "Choose today or a day after it."));
		}
	}

	private static PaymentMethod methodOf(String method) {
		return PaymentMethod.find(method == null ? "" : method.strip())
				.orElseThrow(() -> new Refused(Refusal.INVALID, "Choose how the deposit was paid.",
						Map.of("method", "Use bank_transfer, duitnow or cash.")));
	}

	/** The quotation's printing method, which is the service whose stages the job takes. */
	private String printingMethodOf(Quotation quotation) {
		return specifications.findByQuotationIdOrderBySortOrderAscIdAsc(quotation.id()).stream()
				.filter(saved -> saved.kind() == OrderToPrice.SpecificationKind.PRINTING_METHOD)
				.map(QuotationSpecification::name)
				.findFirst()
				.orElse(null);
	}

	/**
	 * COPIES the shop's production steps for this printing method into the job.
	 * Changing the steps later does not change this job. A method with no steps
	 * set gives a job with no stages, which Settings (step 6) will fill.
	 */
	private List<JobStage> copyTheStages(AskingAccount account, Job job, String printingMethod) {
		if (printingMethod == null) {
			return List.of();
		}
		List<String> labels = database.sql("""
				SELECT label FROM production_step
				WHERE shop_id = ? AND printing_method = ?
				ORDER BY position""")
				.param(account.shopId())
				.param(printingMethod)
				.query(String.class)
				.list();

		List<JobStage> copied = new ArrayList<>();
		for (int at = 0; at < labels.size(); at++) {
			copied.add(stages.save(new JobStage(account.shopId(), job.id(), at + 1, labels.get(at))));
		}
		stages.flush();
		return copied;
	}

	/** INV-0001, taken inside this transaction so two invoices cannot take the same one (D-X). */
	private String nextInvoiceNumber(AskingAccount account) {
		DocumentNumber counter = numbers.findByShopIdAndKind(account.shopId(), INVOICE)
				.orElseGet(() -> numbers.saveAndFlush(new DocumentNumber(account.shopId(), INVOICE)));
		long next = counter.takeTheNext();
		numbers.saveAndFlush(counter);
		return "INV-%04d".formatted(next);
	}

	private LocalDate today() {
		return LocalDate.ofInstant(clock.instant(), THE_SHOPS_DAY);
	}

	private static String tidy(String value) {
		if (value == null) {
			return null;
		}
		String tidied = value.strip();
		return tidied.isEmpty() ? null : tidied;
	}

}
