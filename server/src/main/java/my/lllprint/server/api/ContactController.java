package my.lllprint.server.api;

import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import my.lllprint.server.contacts.Contact;
import my.lllprint.server.contacts.ContactService;
import my.lllprint.server.identity.AskingAccount;
import my.lllprint.server.order.CustomerHistoryService;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * The customers (FR-9, SDD section 6).
 *
 * <p>Admin's alone. Module 1 adds a customer while an order is being typed;
 * module 4 builds the full screen.
 *
 * <p>There is no address that deletes one. A customer a quotation points at is
 * never deleted, and MySQL refuses it anyway (SEC-9).
 */
@RestController
@RequestMapping("/api/v1/contacts")
public class ContactController {

	private final ContactService contacts;

	private final CustomerHistoryService histories;

	private final CurrentAccount current;

	public ContactController(ContactService contacts, CustomerHistoryService histories, CurrentAccount current) {
		this.contacts = contacts;
		this.histories = histories;
		this.current = current;
	}

	/**
	 * The list, or the ones whose name contains what was searched for (FR-14),
	 * each with how many quotations it has and the newest one.
	 */
	@GetMapping
	public List<ContactListReply> list(@RequestParam(required = false) String search) {
		// Customers, and the quotation form's customer search.
		AskingAccount account = current.requirePage("customers:view", "documents:view");
		Map<Long, CustomerHistoryService.Summary> summaries = histories.summaries(account);
		return contacts.list(account, search).stream()
				.map(contact -> ContactListReply.of(contact, summaries.get(contact.id())))
				.toList();
	}

	/** Customer history: quotations, invoices, payments and the totals (canvas-F CustomerHistory.html). */
	@GetMapping("/{id}/history")
	public HistoryReply history(@PathVariable Long id) {
		CustomerHistoryService.History found = histories.history(current.requirePageWithPrices("customers:view"), id);
		return new HistoryReply(ContactReply.of(found.contact()), found.totalInvoicedSen(), found.invoiceCount(),
				found.outstandingSen(), found.orderCount(), found.quotations(), found.invoices(), found.payments());
	}

	@GetMapping("/{id}")
	public ContactReply one(@PathVariable Long id) {
		return ContactReply.of(contacts.one(current.requirePage("customers:view", "documents:view"), id));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public ContactReply add(@Valid @RequestBody CustomerDetails request) {
		return ContactReply.of(contacts.add(current.requirePage("customers:add", "documents:add"), request.name(), request.phone(),
				request.email(), request.address(), request.internalNote()));
	}

	@PutMapping("/{id}")
	public ContactReply change(@PathVariable Long id, @Valid @RequestBody ChangeCustomer request) {
		return ContactReply.of(contacts.change(current.requirePage("customers:edit"), id, request.version(), request.name(),
				request.phone(), request.email(), request.address(), request.internalNote()));
	}

	public record CustomerDetails(
			@NotBlank(message = "Type the customer's name.") @Size(max = 200) String name,
			@Size(max = 40) String phone,
			@Size(max = 254) String email,
			@Size(max = 500) String address,
			@Size(max = 2000) String internalNote) {
	}

	public record ChangeCustomer(
			@NotBlank(message = "Type the customer's name.") @Size(max = 200) String name,
			@Size(max = 40) String phone,
			@Size(max = 254) String email,
			@Size(max = 500) String address,
			@Size(max = 2000) String internalNote,
			long version) {
	}

	/**
	 * What a screen is told about a customer.
	 *
	 * <p>The note for the shop is here, because this address is Admin's. The
	 * address behind the customer's own link does not select it (FR-9.5).
	 */
	/** One row of the Customers list: the customer, how many quotations, and the newest one. */
	public record ContactListReply(Long id, String name, String phone, String email, String address,
			String internalNote, Long version, int quotations, String latestNumber, String latestJobTitle) {

		static ContactListReply of(Contact contact, CustomerHistoryService.Summary summary) {
			return new ContactListReply(contact.id(), contact.name(), contact.phone(), contact.email(),
					contact.address(), contact.internalNote(), contact.version(),
					summary == null ? 0 : summary.quotations(), summary == null ? null : summary.latestNumber(),
					summary == null ? null : summary.latestJobTitle());
		}

	}

	public record HistoryReply(ContactReply customer, long totalInvoicedSen, int invoiceCount, long outstandingSen,
			int orderCount, List<CustomerHistoryService.QuotationLine> quotations,
			List<CustomerHistoryService.InvoiceLine> invoices, List<CustomerHistoryService.PaymentLine> payments) {
	}

	public record ContactReply(Long id, String name, String phone, String email, String address,
			String internalNote, Long version) {

		static ContactReply of(Contact contact) {
			return new ContactReply(contact.id(), contact.name(), contact.phone(), contact.email(),
					contact.address(), contact.internalNote(), contact.version());
		}

	}

}
