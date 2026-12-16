package my.lllprint.server.api;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

import my.lllprint.server.invoice.PaidSoFar;
import my.lllprint.server.job.JobProgress;
import my.lllprint.server.job.JobStage;
import my.lllprint.server.order.PaymentService;

/**
 * What the customer sees on the invoice link and the tracking link (canvas-F
 * InvoiceView.html and TrackOrder.html).
 *
 * <p>Built field by field from what a customer may see, like the quotation's
 * copy: no internal notes, no staff names, no tracking of who recorded what,
 * no version.
 */
public final class CustomerLinkReplies {

	private static final ZoneId THE_SHOPS_DAY = ZoneId.of("Asia/Kuala_Lumpur");

	private CustomerLinkReplies() {
	}

	public record Paid(long amountSen, LocalDate paidOn, boolean deposit) {
	}

	public record Invoice(
			String number,
			LocalDate issuedOn,
			LocalDate dueDate,
			String orderNumber,
			String customerPhone,
			String paymentState,
			long grandTotalSen,
			long paidSen,
			long balanceSen,
			List<Paid> payments,
			/** The job's delivery address when a courier takes it; null for self collect. */
			String deliveryAddress,
			/** The job was cancelled. Amounts and payments stay as they are. */
			boolean jobCancelled,
			/** The quotation the invoice was made from, as the customer already saw it. */
			CustomerQuotationReply quotation) {

		public static Invoice of(PaymentService.CustomerInvoice found) {
			var row = found.row();
			String plan = row.job().handoverPlan();
			boolean courier = plan != null && !"collect".equals(plan);
			return new Invoice(row.invoice().number(), row.invoice().issuedOn(), row.job().dueDate(),
					row.quotationNumber(), row.job().customerPhone(), row.paid().state().code(),
					row.invoice().grandTotalSen(), row.paid().paidSen(), row.paid().balanceSen(),
					row.payments().stream().map(payment -> new Paid(payment.amountSen(), payment.paidOn(),
							row.isDeposit(payment))).toList(),
					courier ? row.job().deliveryAddress() : null, row.job().isCancelled(),
					CustomerQuotationReply.of(found.quotation()));
		}

	}

	/** One step on "Where your order is": done, now or wait, and the day it was done. */
	public record Step(String name, String state, LocalDate on) {
	}

	public record Payment(long grandTotalSen, long paidSen, long balanceSen, boolean depositPaid) {
	}

	public record Row(String variant, String size, int quantity) {
	}

	public record Tracking(
			String shopName,
			String shopPhone,
			String number,
			String invoiceNumber,
			String jobTitle,
			List<String> services,
			long pieces,
			LocalDate dueDate,
			String stageNow,
			/** Late and not handed over yet. The customer sees "Delayed"; "Due soon" is for staff only. */
			boolean delayed,
			List<Step> steps,
			Payment payment,
			List<Row> rows,
			/** Where a Sent out order went; null until then and for Collected. */
			String deliveryAddress,
			/** The courier's tracking number; null until Sent out, and optional even then. */
			String trackingNumber,
			/** The job was cancelled: the page shows a short note in place of the steps. */
			boolean cancelled) {

		public static Tracking of(PaymentService.Tracking found) {
			var view = found.job();
			var job = view.job();
			var shop = found.quotation().shop();

			List<Step> steps = new ArrayList<>();
			steps.add(new Step("Order received", "done", dayOf(job.confirmedAt())));
			boolean nowGiven = false;
			for (JobStage stage : view.stages()) {
				if (stage.isFinished()) {
					steps.add(new Step(stage.label(), "done", dayOf(stage.finishedAt())));
				}
				else if (stage.isStarted() && !nowGiven) {
					steps.add(new Step(stage.label(), "now", null));
					nowGiven = true;
				}
				else {
					steps.add(new Step(stage.label(), "wait", null));
				}
			}
			boolean ready = view.group() == JobProgress.Group.READY;
			steps.add(job.isHandedOver()
					? new Step(view.stageNow(), "done", dayOf(job.handedOverAt()))
					: new Step("Sent out or ready for collection", ready ? "now" : "wait", null));

			boolean open = view.group() != JobProgress.Group.COMPLETED && view.group() != JobProgress.Group.CANCELLED;
			var invoice = found.invoice();
			// "Deposit" means still only partly paid. Once settled in full, it is
			// just "Paid" - whether a deposit payment happened in the past does not
			// matter any more.
			Payment payment = invoice == null ? null
					: new Payment(invoice.invoice().grandTotalSen(), invoice.paid().paidSen(),
							invoice.paid().balanceSen(), invoice.paid().state() == PaidSoFar.State.PART_PAID);

			return new Tracking(shop.name(), shop.phone(), job.number(),
					invoice == null ? null : invoice.invoice().number(), job.jobTitle(), view.services(),
					view.pieces(), job.dueDate(), view.stageNow(), open && found.today().isAfter(job.dueDate()),
					steps, payment,
					view.rows().stream().map(row -> new Row(row.variant(), row.size(), row.quantity())).toList(),
					// The job keeps the planned address before it goes out; the customer
					// sees "Sent to" only once it was really sent out.
					"sent_out".equals(job.handedOverHow()) ? job.deliveryAddress() : null, job.trackingNumber(),
					job.isCancelled());
		}

		private static LocalDate dayOf(Instant at) {
			return at == null ? null : LocalDate.ofInstant(at, THE_SHOPS_DAY);
		}

	}

}
