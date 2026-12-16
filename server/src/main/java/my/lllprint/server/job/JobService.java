package my.lllprint.server.job;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import my.lllprint.server.api.Refusal;
import my.lllprint.server.api.Refused;
import my.lllprint.server.identity.AskingAccount;
import my.lllprint.server.identity.StaffAccount;
import my.lllprint.server.identity.StaffAccountRepository;
import my.lllprint.server.invoice.Invoice;
import my.lllprint.server.invoice.InvoiceRepository;
import my.lllprint.server.invoice.Payment;
import my.lllprint.server.invoice.PaymentRepository;
import my.lllprint.server.order.OrderToPrice;
import my.lllprint.server.order.QuotationRepository;
import my.lllprint.server.order.QuotationGarmentGroup;
import my.lllprint.server.order.QuotationGarmentGroupRepository;
import my.lllprint.server.order.QuotationSize;
import my.lllprint.server.order.QuotationSizeRepository;
import my.lllprint.server.order.QuotationSpecification;
import my.lllprint.server.order.QuotationSpecificationRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Print Jobs (BUILD_PLAN step 2, boards canvas-F Jobs.html, JobJourney.html
 * and EditJob.html).
 *
 * <p>The stage rules: only the next stage can start, and only when no other
 * stage is in progress; a started stage can finish; a finished stage can be
 * re-opened, which puts every later stage back to waiting. Each start and
 * finish records the time and who did it. The last step is the hand over, sent
 * out or collected, which needs every stage finished first.
 *
 * <p>Finish, Re-open, the hand over, Restart and Cancel each add a line to the
 * job history ({@link JobEvent}), so a re-open does not wipe out the record of
 * what was done before it.
 */
@Service
public class JobService {

	/** How an order can be sent out (canvas-F JobJourney.html). */
	public static final Set<String> SENT_WITH = Set.of("J&T Express", "Lalamove", "Bus", "Other");

	/** The plan chosen in Edit job. Delivery comes from the quotation: a courier not chosen yet. */
	public static final Set<String> HANDOVER_PLANS =
			Set.of("collect", "delivery", "jt_express", "lalamove", "bus", "other");

	/** The couriers a plan can name; on a quotation any of them means Delivery. */
	public static final Set<String> COURIERS = Set.of("jt_express", "lalamove", "bus", "other");

	private final JobRepository jobs;

	private final JobStageRepository stages;

	private final JobRowRepository rows;

	private final QuotationSpecificationRepository specifications;

	private final QuotationGarmentGroupRepository garmentGroups;

	private final QuotationSizeRepository sizes;

	private final StaffAccountRepository accounts;

	private final InvoiceRepository invoices;

	private final PaymentRepository payments;

	private final JobEventRepository events;

	private final QuotationRepository quotations;

	private final Clock clock;

	public JobService(JobRepository jobs, JobStageRepository stages, JobRowRepository rows,
			QuotationSpecificationRepository specifications, QuotationGarmentGroupRepository garmentGroups,
			QuotationSizeRepository sizes, StaffAccountRepository accounts, InvoiceRepository invoices,
			PaymentRepository payments, JobEventRepository events, QuotationRepository quotations, Clock clock) {
		this.jobs = jobs;
		this.stages = stages;
		this.rows = rows;
		this.specifications = specifications;
		this.garmentGroups = garmentGroups;
		this.sizes = sizes;
		this.accounts = accounts;
		this.invoices = invoices;
		this.payments = payments;
		this.events = events;
		this.quotations = quotations;
		this.clock = clock;
	}

	/** One row of the job, saved or still the quotation's own. */
	public record Row(String variant, String size, int quantity, String name, String number) {
	}

	/**
	 * One job with everything the list, the popup and Edit job show. The notes
	 * typed on the quotation's rows ("L: nama") are kept for the job sheet. The
	 * invoice's id and balance are for the hand over, which is refused while
	 * money is due.
	 */
	public record JobView(Job job, List<JobStage> stages, List<Row> rows, boolean rowsTyped, long orderPieces,
			List<String> services, JobProgress.Group group, String stageNow, Map<Long, String> names,
			String material, List<String> rowNotes, Long invoiceId, long balanceSen, List<JobEvent> history) {

		public long pieces() {
			return rows.stream().mapToLong(Row::quantity).sum();
		}

		public String nameOf(Long accountId) {
			return accountId == null ? null : names.get(accountId);
		}

	}

	@Transactional(readOnly = true)
	public List<JobView> list(AskingAccount account) {
		return jobs.findByShopIdOrderByIdDesc(account.shopId()).stream().map(this::view).toList();
	}

	@Transactional(readOnly = true)
	public JobView read(AskingAccount account, Long jobId) {
		return view(find(account, jobId));
	}

	@Transactional(readOnly = true)
	public JobView readByPublicToken(String token) {
		String link = token == null ? "" : token.strip();
		return view(jobs.findByPublicToken(link)
				// A dead link and one that never existed are answered the same (SEC-5).
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "This link does not open an order.")));
	}

	/** Somebody a stage can be given to, with how many open jobs they already have. */
	public record StaffChoice(Long id, String name, String role, long openJobs) {
	}

	@Transactional(readOnly = true)
	public List<StaffChoice> staffChoices(AskingAccount account) {
		List<StaffChoice> choices = new ArrayList<>();
		for (StaffAccount person : accounts.findByShopIdOrderByNameAsc(account.shopId())) {
			if (!person.isActive()) {
				continue;
			}
			long open = stages.findByAssignedTo(person.id()).stream()
					.filter(stage -> !stage.isFinished())
					.map(JobStage::jobId).distinct()
					.filter(id -> jobs.findById(id).map(job -> !job.isCancelled() && !job.isHandedOver()).orElse(false))
					.count();
			choices.add(new StaffChoice(person.id(), person.name(), person.role().code(), open));
		}
		return choices;
	}

	/**
	 * Assign staff: one stage, or with no stage every stage not yet finished
	 * ("Whole job"). Nobody given takes the assignment away.
	 */
	@Transactional
	public JobView assign(AskingAccount account, Long jobId, Long stageId, Long staffAccountId) {
		Job job = findActive(account, jobId);
		if (staffAccountId != null) {
			StaffAccount person = accounts.findById(staffAccountId)
					.filter(found -> found.shopId().equals(account.shopId()) && found.isActive())
					.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "That person is not on this shop's staff."));
			staffAccountId = person.id();
		}
		List<JobStage> all = stagesOf(job);
		List<JobStage> given = stageId == null
				? all.stream().filter(stage -> !stage.isFinished()).toList()
				: List.of(stageIn(all, stageId));
		for (JobStage stage : given) {
			stage.assign(staffAccountId);
			stages.save(stage);
		}
		stages.flush();
		return view(job);
	}

	@Transactional
	public JobView start(AskingAccount account, Long jobId, Long stageId) {
		Job job = findMovable(account, jobId);
		List<JobStage> all = stagesOf(job);
		JobStage stage = stageIn(all, stageId);
		if (stage.isStarted()) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "This stage has already started.");
		}
		if (all.stream().anyMatch(JobStage::isInProgress)) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "Finish the stage in progress first.");
		}
		if (all.stream().anyMatch(earlier -> earlier.position() < stage.position() && !earlier.isFinished())) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "Only the next stage can start.");
		}
		stage.started(clock.instant(), account.accountId());
		stages.saveAndFlush(stage);
		return view(job);
	}

	@Transactional
	public JobView finish(AskingAccount account, Long jobId, Long stageId) {
		Job job = findMovable(account, jobId);
		JobStage stage = stageIn(stagesOf(job), stageId);
		if (!stage.isInProgress()) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "Start this stage before finishing it.");
		}
		stage.finished(clock.instant(), account.accountId());
		stages.saveAndFlush(stage);
		record(account, job, JobEvent.STAGE_FINISHED, stage.label());
		return view(job);
	}

	/** Back to in progress. Every later stage, and the hand over, go back to waiting. */
	@Transactional
	public JobView reopen(AskingAccount account, Long jobId, Long stageId) {
		Job job = findActive(account, jobId);
		List<JobStage> all = stagesOf(job);
		JobStage stage = stageIn(all, stageId);
		if (!stage.isFinished()) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "Only a finished stage can be re-opened.");
		}
		stage.reopened();
		for (JobStage later : all) {
			if (later.position() > stage.position()) {
				later.cleared();
			}
		}
		stages.saveAllAndFlush(all);
		job.notHandedOver();
		jobs.saveAndFlush(job);
		record(account, job, JobEvent.STAGE_REOPENED, stage.label());
		return view(job);
	}

	/** Re-open the hand over: the order is back in the shop, ready to go out again. */
	@Transactional
	public JobView reopenHandOver(AskingAccount account, Long jobId) {
		Job job = findActive(account, jobId);
		if (!job.isHandedOver()) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "This order has not been handed over yet.");
		}
		job.notHandedOver();
		jobs.saveAndFlush(job);
		record(account, job, JobEvent.HAND_OVER_REOPENED, null);
		return view(job);
	}

	/** Restart: every stage back to waiting, and the hand over taken back. */
	@Transactional
	public JobView restart(AskingAccount account, Long jobId) {
		Job job = findActive(account, jobId);
		List<JobStage> all = stagesOf(job);
		all.forEach(JobStage::cleared);
		stages.saveAllAndFlush(all);
		job.notHandedOver();
		jobs.saveAndFlush(job);
		record(account, job, JobEvent.RESTARTED, null);
		return view(job);
	}

	@Transactional
	public JobView target(AskingAccount account, Long jobId, Long stageId, LocalDate targetDate) {
		Job job = findActive(account, jobId);
		JobStage stage = stageIn(stagesOf(job), stageId);
		stage.target(targetDate);
		stages.saveAndFlush(stage);
		return view(job);
	}

	/** What Hand over sends: sent out (with what, and an optional tracking number) or collected. */
	public record HandOver(String how, String via, String trackingNumber, String deliveryAddress) {
	}

	@Transactional
	public JobView handOver(AskingAccount account, Long jobId, HandOver asked) {
		Job job = findMovable(account, jobId);
		if (!stagesOf(job).stream().allMatch(JobStage::isFinished)) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "Finish every stage before handing the order over.");
		}
		// Hand over with money due is blocked (BUILD_PLAN Product rules, "Hand over").
		// Confirm order with RM 0 stays allowed; only the hand over waits for the payment.
		long dueSen = balanceOf(job);
		if (dueSen > 0) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, account.seesPrices()
					? ringgit(dueSen) + " still due. Record the payment first."
					: "Money is still due on this order. Record the payment first.");
		}
		String how = tidy(asked.how());
		if ("collected".equals(how)) {
			job.handedOver("collected", null, null, null, clock.instant(), account.accountId());
		}
		else if ("sent_out".equals(how)) {
			String via = tidy(asked.via());
			if (via == null || !SENT_WITH.contains(via)) {
				throw new Refused(Refusal.INVALID, "Choose how it was sent.",
						Map.of("via", "Use J&T Express, Lalamove, Bus or Other."));
			}
			String address = tidy(asked.deliveryAddress());
			if (address == null) {
				throw new Refused(Refusal.INVALID, "Type the delivery address.",
						Map.of("deliveryAddress", "A Sent out order needs a delivery address."));
			}
			job.handedOver("sent_out", via, tidy(asked.trackingNumber()), address, clock.instant(),
					account.accountId());
		}
		else {
			throw new Refused(Refusal.INVALID, "Choose sent out or collected.",
					Map.of("how", "Use sent_out or collected."));
		}
		jobs.saveAndFlush(job);
		record(account, job, "collected".equals(how) ? JobEvent.COLLECTED : JobEvent.SENT_OUT, null);
		return view(job);
	}

	@Transactional
	public JobView cancel(AskingAccount account, Long jobId) {
		Job job = findMovable(account, jobId);
		job.cancelled(clock.instant());
		jobs.saveAndFlush(job);
		// The order is off, so its quotation says Cancelled too. The invoice and
		// its payments stay as they are; a refund is handled outside the system.
		quotations.findByIdAndShopId(job.quotationId(), account.shopId()).ifPresent(quotation -> {
			quotation.jobCancelled(job.cancelledAt());
			quotations.saveAndFlush(quotation);
		});
		record(account, job, JobEvent.CANCELLED, null);
		return view(job);
	}

	/** One line of the job history, now, by whoever asked. */
	private void record(AskingAccount account, Job job, String kind, String stageLabel) {
		events.saveAndFlush(new JobEvent(job.shopId(), job.id(), kind, stageLabel, clock.instant(),
				account.accountId()));
	}

	/** What Edit job sends. Pieces may change; the invoice does not. */
	public record Edited(String jobTitle, LocalDate dueDate, String handoverPlan, String deliveryAddress,
			String notes, List<Row> rows, Long version) {
	}

	@Transactional
	public JobView edit(AskingAccount account, Long jobId, Edited asked) {
		Job job = findActive(account, jobId);
		if (asked.version() == null || !asked.version().equals(job.version())) {
			throw new Refused(Refusal.CHANGED_BY_SOMEONE_ELSE,
					"Someone else changed this job. Close it and open it again.");
		}
		String title = tidy(asked.jobTitle());
		if (title == null) {
			throw new Refused(Refusal.INVALID, "Type the job title.", Map.of("jobTitle", "Type the job title."));
		}
		if (asked.dueDate() == null) {
			throw new Refused(Refusal.INVALID, "Choose the due date.", Map.of("dueDate", "Choose the due date."));
		}
		String plan = tidy(asked.handoverPlan());
		if (plan != null && !HANDOVER_PLANS.contains(plan)) {
			throw new Refused(Refusal.INVALID, "Choose how the order is handed over.",
					Map.of("handoverPlan", "Use collect, delivery, jt_express, lalamove, bus or other."));
		}
		List<Row> typed = asked.rows() == null ? List.of() : asked.rows();
		if (typed.isEmpty()) {
			throw new Refused(Refusal.INVALID, "Keep at least one row.", Map.of("rows", "Keep at least one row."));
		}
		for (int at = 0; at < typed.size(); at++) {
			Row row = typed.get(at);
			if (tidy(row.variant()) == null || tidy(row.size()) == null || row.quantity() < 1) {
				throw new Refused(Refusal.INVALID, "Row " + (at + 1) + " needs a variant, a size and 1 or more.",
						Map.of("rows[" + at + "]", "Type the variant, the size and how many."));
			}
		}

		// The delivery address is kept only for a courier; self collect needs none.
		String address = plan == null || "collect".equals(plan) ? null : tidy(asked.deliveryAddress());
		job.edited(title, asked.dueDate(), plan, address, tidy(asked.notes()));
		jobs.saveAndFlush(job);

		rows.deleteByJobId(job.id());
		rows.flush();
		for (int at = 0; at < typed.size(); at++) {
			Row row = typed.get(at);
			rows.save(new JobRow(account.shopId(), job.id(), at + 1, tidy(row.variant()), tidy(row.size()),
					row.quantity(), tidy(row.name()), tidy(row.number())));
		}
		rows.flush();
		return view(job);
	}

	private Job find(AskingAccount account, Long jobId) {
		return jobs.findByIdAndShopId(jobId, account.shopId())
				// Another shop's job is answered exactly like one that does not exist (SEC-2).
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "That job is not in this shop."));
	}

	private Job findActive(AskingAccount account, Long jobId) {
		Job job = find(account, jobId);
		if (job.isCancelled()) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "This job was cancelled.");
		}
		return job;
	}

	/** A job whose stages can still move: not cancelled and not handed over. */
	private Job findMovable(AskingAccount account, Long jobId) {
		Job job = findActive(account, jobId);
		if (job.isHandedOver()) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "This order has already been handed over.");
		}
		return job;
	}

	private List<JobStage> stagesOf(Job job) {
		return stages.findByJobIdOrderByPositionAsc(job.id());
	}

	private static JobStage stageIn(List<JobStage> all, Long stageId) {
		return all.stream().filter(stage -> stage.id().equals(stageId)).findFirst()
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "That stage is not on this job."));
	}

	private JobView view(Job job) {
		List<JobStage> found = stagesOf(job);
		List<JobRow> saved = rows.findByJobIdOrderByPositionAsc(job.id());
		List<Row> fromTheQuotation = rowsOfTheQuotation(job.quotationId());
		List<Row> shown = saved.isEmpty() ? fromTheQuotation
				: saved.stream().map(row -> new Row(row.variant(), row.size(), row.quantity(), row.name(),
						row.number())).toList();
		long orderPieces = fromTheQuotation.stream().mapToLong(Row::quantity).sum();

		List<QuotationSpecification> specs = specifications.findByQuotationIdOrderBySortOrderAscIdAsc(job.quotationId());
		List<String> services = specs.stream()
				.filter(spec -> spec.kind() == OrderToPrice.SpecificationKind.PRINTING_METHOD)
				.map(QuotationSpecification::name)
				.toList();
		String material = specs.stream()
				.filter(spec -> spec.kind() == OrderToPrice.SpecificationKind.MATERIAL)
				.map(QuotationSpecification::name)
				.findFirst().orElse(null);

		JobProgress.Facts facts = new JobProgress.Facts(job.isCancelled(), job.handedOverHow(), job.handedOverVia(),
				job.handoverPlan());
		List<JobProgress.Stage> plain = found.stream()
				.map(stage -> new JobProgress.Stage(stage.label(), stage.isStarted(), stage.isFinished()))
				.toList();

		List<JobEvent> history = events.findByJobIdOrderByHappenedAtAscIdAsc(job.id());
		List<Long> who = Stream.of(Stream.of(job.handedOverBy()),
				found.stream().flatMap(stage -> Stream.of(stage.startedBy(), stage.finishedBy(), stage.assignedTo())),
				history.stream().map(JobEvent::doneBy))
				.flatMap(each -> each)
				.filter(Objects::nonNull).distinct().toList();
		Map<Long, String> names = new HashMap<>();
		for (StaffAccount person : accounts.findAllById(who)) {
			names.put(person.id(), person.name());
		}

		Invoice invoice = invoices.findByJobId(job.id()).orElse(null);
		return new JobView(job, found, shown, !saved.isEmpty(), orderPieces, services,
				JobProgress.groupOf(facts, plain), JobProgress.stageNow(facts, plain), names, material,
				rowNotesOfTheQuotation(job.quotationId()), invoice == null ? null : invoice.id(), balanceOf(invoice),
				history);
	}

	/** What is still due on the job's invoice; nothing when it has none. */
	private long balanceOf(Job job) {
		return balanceOf(invoices.findByJobId(job.id()).orElse(null));
	}

	private long balanceOf(Invoice invoice) {
		if (invoice == null) {
			return 0;
		}
		long paidSen = payments.findByInvoiceIdOrderByPaidOnAscIdAsc(invoice.id()).stream()
				.mapToLong(Payment::amountSen).sum();
		return Math.max(0, invoice.grandTotalSen() - paidSen);
	}

	/** "RM 370.00", for the one refusal that names an amount. */
	private static String ringgit(long sen) {
		return "RM %,d.%02d".formatted(sen / 100, sen % 100);
	}

	/**
	 * The notes typed on the quotation's rows, for the job sheet: "L: nama" for
	 * a size's note, and the variant with its group note.
	 */
	private List<String> rowNotesOfTheQuotation(Long quotationId) {
		List<String> found = new ArrayList<>();
		for (QuotationGarmentGroup group : garmentGroups.findByQuotationIdOrderBySortOrderAscIdAsc(quotationId)) {
			String variant = Stream.of(group.neck(), group.sleeve())
					.filter(Objects::nonNull)
					.map(OrderToPrice.Chosen::name)
					.filter(Objects::nonNull)
					.collect(Collectors.joining(" "));
			if (group.note() != null && !group.note().isBlank()) {
				found.add((variant.isEmpty() ? "Standard" : variant) + ": " + group.note().strip());
			}
			for (QuotationSize size : sizes.findByGarmentGroupIdOrderBySortOrderAscIdAsc(group.id())) {
				if (size.note() != null && !size.note().isBlank()) {
					found.add(size.name() + ": " + size.note().strip());
				}
			}
		}
		return found;
	}

	/** The quotation's sizes as rows: "Roundneck Short sleeve", M, 20. */
	private List<Row> rowsOfTheQuotation(Long quotationId) {
		List<Row> found = new ArrayList<>();
		for (QuotationGarmentGroup group : garmentGroups.findByQuotationIdOrderBySortOrderAscIdAsc(quotationId)) {
			String variant = Stream.of(group.neck(), group.sleeve())
					.filter(Objects::nonNull)
					.map(OrderToPrice.Chosen::name)
					.filter(Objects::nonNull)
					.collect(Collectors.joining(" "));
			for (QuotationSize size : sizes.findByGarmentGroupIdOrderBySortOrderAscIdAsc(group.id())) {
				if (size.quantity() > 0) {
					found.add(new Row(variant.isEmpty() ? "Standard" : variant, size.name(), size.quantity(), null,
							null));
				}
			}
		}
		return found;
	}

	private static String tidy(String value) {
		if (value == null) {
			return null;
		}
		String tidied = value.strip();
		return tidied.isEmpty() ? null : tidied;
	}

}
