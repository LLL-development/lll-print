package my.lllprint.server.api;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import my.lllprint.server.order.ConfirmOrderService;
import my.lllprint.server.order.PaymentService;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The invoices made by Confirm order, for the Invoices side of Documents, and
 * Record payment. Admin only, like quotations.
 */
@RestController
@RequestMapping("/api/v1/invoices")
public class InvoiceController {

	private final ConfirmOrderService confirming;

	private final PaymentService paying;

	private final CurrentAccount current;

	public InvoiceController(ConfirmOrderService confirming, PaymentService paying, CurrentAccount current) {
		this.confirming = confirming;
		this.paying = paying;
		this.current = current;
	}

	@GetMapping
	public List<InvoiceReply> list() {
		return confirming.invoices(current.requirePageWithPrices("documents:view", "reminders:view")).stream().map(InvoiceReply::of).toList();
	}

	@GetMapping("/{id}")
	public InvoiceReply one(@PathVariable Long id) {
		return InvoiceReply.of(paying.read(current.requirePageWithPrices("documents:view"), id));
	}

	/** Record payment: any amount up to the balance. The reply is the invoice with the new balance. */
	@PostMapping("/{id}/payments")
	@ResponseStatus(HttpStatus.CREATED)
	public InvoiceReply pay(@PathVariable Long id, @Valid @RequestBody Pay request) {
		return InvoiceReply.of(paying.record(current.requirePageWithPrices("documents:edit"), id,
				new PaymentService.ToRecord(request.amountSen(), request.method(), request.paidOn())));
	}

	public record Pay(
			@NotNull(message = "Type the amount received.") Long amountSen,
			@NotBlank(message = "Choose how it was paid.") String method,
			LocalDate paidOn) {
	}

}
