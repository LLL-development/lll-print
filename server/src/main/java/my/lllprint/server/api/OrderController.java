package my.lllprint.server.api;

import my.lllprint.server.identity.AskingAccount;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import my.lllprint.server.order.ConfirmOrderService;
import my.lllprint.server.order.OrderService;
import my.lllprint.server.order.TypedOrder;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The order form: starting one, saving it, and reading it back with its
 * running total (SDD section 6).
 *
 * <p>A draft quotation is the order being typed, so these are the same
 * addresses the quotation uses (FR-1.10, FR-2.1).
 *
 * <p>Typing an order is Admin's work (D-A). The customer never types one and
 * never signs in.
 */
@RestController
@RequestMapping("/api/v1/quotations")
public class OrderController {

	private final OrderService orders;

	private final ConfirmOrderService confirming;

	private final CurrentAccount current;

	public OrderController(OrderService orders, ConfirmOrderService confirming, CurrentAccount current) {
		this.orders = orders;
		this.confirming = confirming;
		this.current = current;
	}

	@GetMapping
	public List<OrderReply> list() {
		// Documents, and Reminders' quote follow-ups. Without prices, the amounts are taken out.
		AskingAccount account = current.requirePage("documents:view", "reminders:view");
		return orders.list(account).stream().map(OrderReply::summaryOf)
				.map(reply -> account.seesPrices() ? reply : reply.withoutPrices()).toList();
	}

	@GetMapping("/{id}")
	public OrderReply one(@PathVariable Long id) {
		return OrderReply.of(orders.read(current.requirePageWithPrices("documents:view"), id));
	}

	/** Starts a draft. The job title is the first thing typed (FR-1.2). */
	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public OrderReply start(@Valid @RequestBody StartOrder request) {
		return OrderReply.summaryOf(orders.startDraft(current.requirePageWithPrices("documents:add"), request.jobTitle()));
	}

	/**
	 * Saves what has been typed and replies with the total worked out again from
	 * the lines.
	 *
	 * <p>The request carries no total. It says which options were chosen and how
	 * many, and the server does the arithmetic (SEC-7).
	 */
	@PutMapping("/{id}")
	public OrderReply save(@PathVariable Long id, @Valid @RequestBody TypedOrder typed) {
		return OrderReply.of(orders.save(current.requirePageWithPrices("documents:add", "documents:edit"), id, typed));
	}

	/** Delete draft: only a draft, never a quotation the customer has been sent. */
	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void deleteDraft(@PathVariable Long id) {
		orders.deleteDraft(current.requirePage("documents:delete"), id);
	}

	/**
	 * Sends it: sets the validity date, makes the customer's link, and freezes
	 * what the customer was shown (FR-2.3, FR-2.4, SEC-9a).
	 *
	 * <p>The server sends nothing itself. It replies with the link, and Admin
	 * copies it and sends it to the customer (FR-2.4).
	 */
	@PostMapping("/{id}/send")
	public OrderReply send(@PathVariable Long id, @Valid @RequestBody Send request) {
		return OrderReply.of(orders.send(current.requirePageWithPrices("documents:edit"), id, request.validUntil()));
	}

	/**
	 * Confirm order: records the deposit and makes the job, its stages, the
	 * invoice and the first payment in one go (BUILD_PLAN step 1).
	 *
	 * <p>Only a sent quotation, even one past its validity date. The request
	 * carries no total; the invoice takes the quotation's own.
	 */
	@PostMapping("/{id}/confirm")
	@ResponseStatus(HttpStatus.CREATED)
	public ConfirmedReply confirm(@PathVariable Long id, @Valid @RequestBody Confirm request) {
		return ConfirmedReply.of(confirming.confirm(current.requirePageWithPrices("documents:edit"), id,
				new ConfirmOrderService.ToConfirm(request.depositSen(), request.method(), request.paidOn(),
						request.dueDate(), request.notes(), request.deliveryAddress())));
	}

	/**
	 * The deposit in sen (0 is pay later), how it was paid, and when the job is
	 * due. The delivery address only when a courier quotation has none yet.
	 */
	public record Confirm(
			@NotNull(message = "Type the deposit, or RM 0 to pay later.") Long depositSen,
			@NotBlank(message = "Choose how the deposit was paid.") String method,
			LocalDate paidOn,
			@NotNull(message = "Choose the due date.") LocalDate dueDate,
			@Size(max = 2000) String notes,
			@Size(max = 500) String deliveryAddress) {
	}

	/**
	 * All that is needed to start. The job title may be blank; a draft needs no
	 * title until it is sent (BUILD_PLAN finish run fixes).
	 */
	public record StartOrder(@Size(max = 200) String jobTitle) {
	}

	/** The last day these prices are offered (FR-2.3). */
	public record Send(@NotNull(message = "Choose the last day this quotation is good for.") LocalDate validUntil) {
	}

}
