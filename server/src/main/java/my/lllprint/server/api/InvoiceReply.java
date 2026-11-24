package my.lllprint.server.api;

import java.time.LocalDate;
import java.util.List;

import my.lllprint.server.order.ConfirmOrderService;

/** One invoice as the Documents list shows it. All money is whole sen. */
public record InvoiceReply(
		Long id,
		String number,
		LocalDate issuedOn,
		String quotationNumber,
		String customerName,
		String customerPhone,
		String jobTitle,
		List<String> services,
		long grandTotalSen,
		long paidSen,
		long balanceSen,
		String paymentState) {

	public static InvoiceReply of(ConfirmOrderService.InvoiceRow row) {
		return new InvoiceReply(row.invoice().id(), row.invoice().number(), row.invoice().issuedOn(),
				row.quotationNumber(), row.job().customerName(), row.job().customerPhone(), row.job().jobTitle(),
				row.services(), row.invoice().grandTotalSen(), row.paid().paidSen(), row.paid().balanceSen(),
				row.paid().state().code());
	}

}
