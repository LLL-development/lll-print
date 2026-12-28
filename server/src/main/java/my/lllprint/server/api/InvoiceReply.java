package my.lllprint.server.api;

import java.time.LocalDate;
import java.util.List;

import my.lllprint.server.order.ConfirmOrderService;

/**
 * One invoice as the Documents list and Record payment show it. All money is
 * whole sen.
 */
public record InvoiceReply(
		Long id,
		String number,
		LocalDate issuedOn,
		LocalDate dueDate,
		Long jobId,
		String quotationNumber,
		String customerName,
		String customerPhone,
		String jobTitle,
		List<String> services,
		long grandTotalSen,
		long paidSen,
		long balanceSen,
		String paymentState,
		/** The customer's invoice link. */
		String publicToken,
		/** The customer's tracking link, which is the job's. */
		String trackingToken,
		/** The job was cancelled. Amounts and payments stay as they are; a refund is outside the system. */
		boolean jobCancelled,
		List<PaymentLine> payments) {

	public record PaymentLine(Long id, long amountSen, String method, LocalDate paidOn, boolean deposit) {
	}

	public static InvoiceReply of(ConfirmOrderService.InvoiceRow row) {
		return new InvoiceReply(row.invoice().id(), row.invoice().number(), row.invoice().issuedOn(),
				row.job().dueDate(), row.job().id(), row.quotationNumber(), row.job().customerName(),
				row.job().customerPhone(), row.job().jobTitle(), row.services(), row.invoice().grandTotalSen(),
				row.paid().paidSen(), row.paid().balanceSen(), row.paid().state().code(),
				row.invoice().publicToken(), row.job().publicToken(), row.job().isCancelled(),
				row.payments().stream().map(payment -> new PaymentLine(payment.id(), payment.amountSen(),
						payment.method().code(), payment.paidOn(), row.isDeposit(payment))).toList());
	}

}
