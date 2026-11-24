package my.lllprint.server.api;

import java.util.List;

import my.lllprint.server.order.ConfirmOrderService;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** The invoices made by Confirm order, for the Invoices side of Documents. Admin only, like quotations. */
@RestController
@RequestMapping("/api/v1/invoices")
public class InvoiceController {

	private final ConfirmOrderService confirming;

	private final CurrentAccount current;

	public InvoiceController(ConfirmOrderService confirming, CurrentAccount current) {
		this.confirming = confirming;
		this.current = current;
	}

	@GetMapping
	public List<InvoiceReply> list() {
		return confirming.invoices(current.requireAdmin()).stream().map(InvoiceReply::of).toList();
	}

}
