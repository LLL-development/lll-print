package my.lllprint.server.api;

import java.time.LocalDate;
import java.util.List;

import my.lllprint.server.order.ConfirmOrderService;

/**
 * What Confirm order made: the job (with the quotation's own number), its
 * stages, and the invoice with how much is paid. All money is whole sen.
 */
public record ConfirmedReply(
		Long jobId,
		String jobNumber,
		LocalDate dueDate,
		List<String> stages,
		Long invoiceId,
		String invoiceNumber,
		long grandTotalSen,
		long paidSen,
		long balanceSen,
		String paymentState) {

	public static ConfirmedReply of(ConfirmOrderService.Confirmed made) {
		return new ConfirmedReply(made.job().id(), made.job().number(), made.job().dueDate(),
				made.stages().stream().map(stage -> stage.label()).toList(),
				made.invoice().id(), made.invoice().number(), made.invoice().grandTotalSen(),
				made.paid().paidSen(), made.paid().balanceSen(), made.paid().state().code());
	}

}
