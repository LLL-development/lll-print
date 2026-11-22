package my.lllprint.server.api;

import my.lllprint.server.order.OrderService;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The customer's copy of a quotation, opened by the link Admin sent them
 * (FR-2.4, D-AC).
 *
 * <p>This is the only address in the whole API that answers without a token
 * saying who is asking, and there is deliberately nothing else under it: no
 * list, no search, and no way to reach another order. A link reaches exactly
 * one quotation, and counting up from one order number to the next reaches
 * nothing (SEC-5).
 *
 * <p>There is no second stored record. This is the quotation itself, filtered
 * by the server to what a customer may see.
 */
@RestController
@RequestMapping("/api/v1/public/quotations")
public class CustomerQuotationController {

	private final OrderService orders;

	public CustomerQuotationController(OrderService orders) {
		this.orders = orders;
	}

	@GetMapping("/{token}")
	public CustomerQuotationReply one(@PathVariable String token) {
		return CustomerQuotationReply.of(orders.readByPublicToken(token));
	}

}
