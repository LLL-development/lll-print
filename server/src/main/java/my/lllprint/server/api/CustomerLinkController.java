package my.lllprint.server.api;

import my.lllprint.server.order.PaymentService;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The customer's invoice and tracking pages, opened by a link with no sign in
 * (BUILD_PLAN step 3). Like the quotation's link, each address reaches exactly
 * one invoice or one job, and there is no list or search under it (SEC-5).
 */
@RestController
@RequestMapping("/api/v1/public")
public class CustomerLinkController {

	private final PaymentService paying;

	public CustomerLinkController(PaymentService paying) {
		this.paying = paying;
	}

	@GetMapping("/invoices/{token}")
	public CustomerLinkReplies.Invoice invoice(@PathVariable String token) {
		return CustomerLinkReplies.Invoice.of(paying.invoiceByPublicToken(token));
	}

	@GetMapping("/track/{token}")
	public CustomerLinkReplies.Tracking track(@PathVariable String token) {
		return CustomerLinkReplies.Tracking.of(paying.trackingByPublicToken(token));
	}

}
