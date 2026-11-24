package my.lllprint.server.order;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import my.lllprint.server.contacts.Contact;
import my.lllprint.server.contacts.ContactService;
import my.lllprint.server.identity.AskingAccount;
import my.lllprint.server.invoice.Payment;
import my.lllprint.server.job.JobService;

/**
 * One customer's quotations, invoices and payments, with the totals the
 * Customer history popup shows (canvas-F CustomerHistory.html). Every figure
 * is worked out here from the same rows Documents reads, never in the browser.
 */
@Service
public class CustomerHistoryService {

	private static final ZoneId THE_SHOPS_DAY = ZoneId.of("Asia/Kuala_Lumpur");

	private final ContactService contacts;

	private final QuotationRepository quotations;

	private final OrderService orders;

	private final ConfirmOrderService confirming;

	private final JobService jobs;

	public CustomerHistoryService(ContactService contacts, QuotationRepository quotations, OrderService orders,
			ConfirmOrderService confirming, JobService jobs) {
		this.contacts = contacts;
		this.quotations = quotations;
		this.orders = orders;
		this.confirming = confirming;
		this.jobs = jobs;
	}

	/** How many quotations a customer has, and the newest one, for the Customers list. */
	public record Summary(int quotations, String latestNumber, String latestJobTitle) {
	}

	@Transactional(readOnly = true)
	public Map<Long, Summary> summaries(AskingAccount account) {
		Map<Long, List<Quotation>> byContact = quotations.findByShopIdOrderByIdDesc(account.shopId()).stream()
				.filter(quotation -> quotation.contactId() != null)
				.collect(Collectors.groupingBy(Quotation::contactId));
		Map<Long, Summary> summaries = new HashMap<>();
		byContact.forEach((contactId, theirs) -> summaries.put(contactId,
				new Summary(theirs.size(), theirs.get(0).number(), theirs.get(0).jobTitle())));
		return summaries;
	}

	public record QuotationLine(Long id, String number, String state, String jobTitle, List<String> services,
			LocalDate sentOn, long pieces, long grandTotalSen) {
	}

	public record InvoiceLine(Long id, String number, String jobTitle, List<String> services, String stageNow,
			LocalDate issuedOn, LocalDate dueDate, long pieces, long grandTotalSen, long balanceSen,
			String paymentState) {
	}

	public record PaymentLine(Long invoiceId, String invoiceNumber, String method, LocalDate paidOn,
			long amountSen, boolean deposit) {
	}

	public record History(Contact contact, long totalInvoicedSen, int invoiceCount, long outstandingSen,
			int orderCount, List<QuotationLine> quotations, List<InvoiceLine> invoices, List<PaymentLine> payments) {
	}

	@Transactional(readOnly = true)
	public History history(AskingAccount account, Long contactId) {
		Contact contact = contacts.one(account, contactId);

		List<QuotationLine> quoted = new ArrayList<>();
		Set<Long> theirQuotationIds = new java.util.HashSet<>();
		for (Quotation quotation : quotations.findByShopIdOrderByIdDesc(account.shopId())) {
			if (!contactId.equals(quotation.contactId())) {
				continue;
			}
			theirQuotationIds.add(quotation.id());
			OrderService.SavedOrder saved = orders.read(account, quotation.id());
			List<String> services = saved.specifications().stream()
					.filter(one -> one.kind() == OrderToPrice.SpecificationKind.PRINTING_METHOD)
					.map(QuotationSpecification::name).toList();
			quoted.add(new QuotationLine(quotation.id(), quotation.number(), quotation.state().code(),
					quotation.jobTitle(), services, dayOf(quotation.sentAt()), saved.workings().pieces(),
					quotation.grandTotalSen()));
		}

		Map<Long, JobService.JobView> viewsByJob = new HashMap<>();
		for (JobService.JobView view : jobs.list(account)) {
			if (theirQuotationIds.contains(view.job().quotationId())) {
				viewsByJob.put(view.job().id(), view);
			}
		}

		List<InvoiceLine> invoiced = new ArrayList<>();
		List<PaymentLine> paid = new ArrayList<>();
		long totalInvoiced = 0;
		long outstanding = 0;
		for (ConfirmOrderService.InvoiceRow row : confirming.invoices(account)) {
			JobService.JobView view = viewsByJob.get(row.job().id());
			if (view == null) {
				continue;
			}
			invoiced.add(new InvoiceLine(row.invoice().id(), row.invoice().number(), row.job().jobTitle(),
					row.services(), view.stageNow(), row.invoice().issuedOn(), row.job().dueDate(), view.pieces(),
					row.invoice().grandTotalSen(), row.paid().balanceSen(), row.paid().state().code()));
			totalInvoiced += row.invoice().grandTotalSen();
			outstanding += row.paid().balanceSen();
			for (Payment payment : row.payments()) {
				paid.add(new PaymentLine(row.invoice().id(), row.invoice().number(), payment.method().code(),
						payment.paidOn(), payment.amountSen(), row.isDeposit(payment)));
			}
		}
		paid.sort(Comparator.comparing(PaymentLine::paidOn).reversed());

		return new History(contact, totalInvoiced, invoiced.size(), outstanding, viewsByJob.size(), quoted, invoiced,
				paid);
	}

	private static LocalDate dayOf(Instant moment) {
		return moment == null ? null : LocalDate.ofInstant(moment, THE_SHOPS_DAY);
	}

}
