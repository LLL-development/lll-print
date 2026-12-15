package my.lllprint.server.order;

import my.lllprint.server.ApiTest;
import my.lllprint.server.catalogue.CatalogueOption;
import my.lllprint.server.catalogue.CatalogueOptionRepository;
import my.lllprint.server.catalogue.ChargedPer;
import my.lllprint.server.catalogue.OptionKind;
import my.lllprint.server.identity.StaffRole;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Record payment, and the customer's invoice and tracking links (BUILD_PLAN
 * step 3, boards canvas-F RecordPayment.html, InvoiceView.html,
 * TrackOrder.html).
 *
 * <p>Needs MySQL 8, like every test built on {@link ApiTest}. The order is ten
 * pieces at RM 30.00, RM 300.00 in all, confirmed with a RM 150.00 deposit and
 * due on 6 November. Today is 30 October 2026.
 */
class PaymentsAndCustomerLinksTests extends ApiTest {

	@TestConfiguration
	static class ClockThatCanBeMoved {

		@Bean
		@Primary
		SendingTheQuotationTests.MovableClock clockForPayments() {
			return new SendingTheQuotationTests.MovableClock(SendingTheQuotationTests.MovableClock.START);
		}

	}

	@Autowired
	private CatalogueOptionRepository options;

	@Autowired
	private SendingTheQuotationTests.MovableClock clock;

	private String token;

	private Long invoiceId;

	@BeforeEach
	void aConfirmedOrderWithADeposit() throws Exception {
		clock.backToTheStart();
		account("admin-pay", StaffRole.ADMIN);
		token = signIn("admin-pay");

		Long cloth = option(OptionKind.MATERIAL, "EYELAT 170gsm", 2800);
		Long sublimation = option(OptionKind.PRINTING_METHOD, "Sublimation", 200);
		Long sizeM = option(OptionKind.SIZE, "M", 0);
		database.sql("INSERT INTO production_step (shop_id, printing_method, position, label) VALUES (?, ?, ?, ?)")
				.param(shopId).param("Sublimation").param(1).param("Print").update();

		String started = send(post("/api/v1/quotations"), "{\"jobTitle\":\"JERSI HARI SUKAN\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		Long orderId = number(started, "\"id\":");
		send(put("/api/v1/quotations/" + orderId), """
				{"jobTitle":"JERSI HARI SUKAN","contactId":null,"dateWanted":null,
				"sourceNote":"An internal note","shippingChargeSen":0,"onePriceOverrideSen":null,
				"specifications":[
				  {"kind":"material","catalogueOptionId":%d},
				  {"kind":"printing_method","catalogueOptionId":%d}],
				"garmentGroups":[{"neckOptionId":null,"sleeveOptionId":null,"note":null,
				  "sizes":[{"catalogueOptionId":%d,"quantity":10}]}],
				"charges":[],"version":0}""".formatted(cloth, sublimation, sizeM))
				.andExpect(status().isOk());
		send(post("/api/v1/quotations/" + orderId + "/send"), "{\"validUntil\":\"2026-11-15\"}")
				.andExpect(status().isOk());
		String confirmed = send(post("/api/v1/quotations/" + orderId + "/confirm"),
				"{\"depositSen\":15000,\"method\":\"bank_transfer\",\"dueDate\":\"2026-11-06\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		invoiceId = number(confirmed, "\"invoiceId\":");
	}

	private Long option(OptionKind kind, String name, long priceSen) {
		return options.saveAndFlush(new CatalogueOption(shopId, kind, name, priceSen, ChargedPer.PIECE, 1)).id();
	}

	private static Long number(String reply, String key) {
		int at = reply.indexOf(key) + key.length();
		int end = at;
		while (end < reply.length() && Character.isDigit(reply.charAt(end))) {
			end++;
		}
		return Long.parseLong(reply.substring(at, end));
	}

	private static String text(String reply, String key) {
		int at = reply.indexOf(key) + key.length() + 1;
		return reply.substring(at, reply.indexOf('"', at));
	}

	private ResultActions send(MockHttpServletRequestBuilder request, String body) throws Exception {
		return server.perform(request.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private ResultActions pay(String body) throws Exception {
		return send(post("/api/v1/invoices/" + invoiceId + "/payments"), body);
	}

	private String theInvoice() throws Exception {
		return server.perform(get("/api/v1/invoices/" + invoiceId).header("Authorization", "Bearer " + token))
				.andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
	}

	@Test
	void the_deposit_is_the_first_payment_on_the_list() throws Exception {
		server.perform(get("/api/v1/invoices/" + invoiceId).header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.payments.length()").value(1))
				.andExpect(jsonPath("$.payments[0].deposit").value(true))
				.andExpect(jsonPath("$.payments[0].method").value("bank_transfer"))
				.andExpect(jsonPath("$.dueDate").value("2026-11-06"));
	}

	@Test
	void any_amount_is_kept_and_the_invoice_follows_its_payments() throws Exception {
		pay("{\"amountSen\":5000,\"method\":\"cash\"}")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.paidSen").value(20000))
				.andExpect(jsonPath("$.balanceSen").value(10000))
				.andExpect(jsonPath("$.paymentState").value("part_paid"))
				.andExpect(jsonPath("$.payments[1].deposit").value(false))
				.andExpect(jsonPath("$.payments[1].paidOn").value("2026-10-30"));

		pay("{\"amountSen\":10000,\"method\":\"duitnow\",\"paidOn\":\"2026-10-29\"}")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.paymentState").value("paid"))
				.andExpect(jsonPath("$.balanceSen").value(0));
	}

	@Test
	void more_than_the_balance_nothing_and_the_future_are_refused() throws Exception {
		pay("{\"amountSen\":15001,\"method\":\"cash\"}").andExpect(status().isBadRequest());
		pay("{\"amountSen\":0,\"method\":\"cash\"}").andExpect(status().isBadRequest());
		pay("{\"amountSen\":100,\"method\":\"cheque\"}").andExpect(status().isBadRequest());
		pay("{\"amountSen\":100,\"method\":\"cash\",\"paidOn\":\"2026-10-31\"}").andExpect(status().isBadRequest());
	}

	@Test
	void the_same_payment_sent_twice_in_a_moment_is_kept_once() throws Exception {
		pay("{\"amountSen\":5000,\"method\":\"cash\"}").andExpect(status().isCreated());

		pay("{\"amountSen\":5000,\"method\":\"cash\"}")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.refusal").value("already_done"));
		server.perform(get("/api/v1/invoices/" + invoiceId).header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.payments.length()").value(2))
				.andExpect(jsonPath("$.balanceSen").value(10000));
	}

	@Test
	void the_same_amount_again_later_is_a_second_payment() throws Exception {
		pay("{\"amountSen\":5000,\"method\":\"cash\"}").andExpect(status().isCreated());
		// A different method is a different payment, even straight away.
		pay("{\"amountSen\":5000,\"method\":\"duitnow\"}").andExpect(status().isCreated());

		clock.moveOn(PaymentService.SAME_PAYMENT_WINDOW.plusSeconds(1));
		pay("{\"amountSen\":5000,\"method\":\"cash\"}")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.paymentState").value("paid"));
	}

	@Test
	void the_same_as_the_deposit_straight_after_confirm_says_a_separate_payment_is_allowed() throws Exception {
		// The deposit (RM 150.00 by bank transfer) was saved by Confirm order a moment ago.
		pay("{\"amountSen\":15000,\"method\":\"bank_transfer\"}")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.refusal").value("already_done"))
				.andExpect(jsonPath("$.message").value("The same amount and method was saved a few seconds ago. "
						+ "If this is a separate payment, wait a moment and save again."));

		clock.moveOn(PaymentService.SAME_PAYMENT_WINDOW.plusSeconds(1));
		pay("{\"amountSen\":15000,\"method\":\"bank_transfer\"}")
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.paymentState").value("paid"));
	}

	@Test
	void a_paid_invoice_takes_no_more() throws Exception {
		pay("{\"amountSen\":15000,\"method\":\"cash\"}").andExpect(status().isCreated());

		pay("{\"amountSen\":100,\"method\":\"cash\"}")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.refusal").value("not_possible_now"));
	}

	@Test
	void the_customer_opens_the_invoice_without_signing_in_and_sees_no_internal_note() throws Exception {
		String link = text(theInvoice(), "\"publicToken\":");

		String seen = server.perform(get("/api/v1/public/invoices/" + link))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.number").value("INV-0001"))
				.andExpect(jsonPath("$.orderNumber").value("Q-0001"))
				.andExpect(jsonPath("$.grandTotalSen").value(30000))
				.andExpect(jsonPath("$.balanceSen").value(15000))
				.andExpect(jsonPath("$.paymentState").value("part_paid"))
				.andExpect(jsonPath("$.payments[0].deposit").value(true))
				.andExpect(jsonPath("$.quotation.jobTitle").value("JERSI HARI SUKAN"))
				.andReturn().getResponse().getContentAsString();

		assertThat(seen).doesNotContain("An internal note").doesNotContain("Test admin-pay");
	}

	@Test
	void the_customer_tracks_the_order_and_sees_delayed_once_it_is_late() throws Exception {
		String link = text(theInvoice(), "\"trackingToken\":");

		server.perform(get("/api/v1/public/track/" + link))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.number").value("Q-0001"))
				.andExpect(jsonPath("$.invoiceNumber").value("INV-0001"))
				.andExpect(jsonPath("$.stageNow").value("Order received"))
				.andExpect(jsonPath("$.delayed").value(false))
				.andExpect(jsonPath("$.steps[0].name").value("Order received"))
				.andExpect(jsonPath("$.steps[0].state").value("done"))
				.andExpect(jsonPath("$.steps[1].name").value("Print"))
				.andExpect(jsonPath("$.steps[2].name").value("Sent out or ready for collection"))
				.andExpect(jsonPath("$.payment.depositPaid").value(true))
				.andExpect(jsonPath("$.rows[0].quantity").value(10));

		clock.moveOn(java.time.Duration.ofDays(8));

		server.perform(get("/api/v1/public/track/" + link)).andExpect(jsonPath("$.delayed").value(true));
	}

	@Test
	void a_link_that_does_not_exist_opens_nothing() throws Exception {
		server.perform(get("/api/v1/public/invoices/not-a-real-link"))
				.andExpect(status().isNotFound());
		server.perform(get("/api/v1/public/track/not-a-real-link"))
				.andExpect(status().isNotFound());
	}

	@Test
	void staff_without_admin_cannot_record_a_payment() throws Exception {
		account("staff-pay", StaffRole.STAFF);
		String staff = signIn("staff-pay");

		server.perform(post("/api/v1/invoices/" + invoiceId + "/payments")
				.header("Authorization", "Bearer " + staff)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"amountSen\":100,\"method\":\"cash\"}"))
				.andExpect(status().isForbidden());
	}

}
