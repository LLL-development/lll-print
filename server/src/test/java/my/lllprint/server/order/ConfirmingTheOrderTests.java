package my.lllprint.server.order;

import java.time.Duration;

import my.lllprint.server.ApiTest;
import my.lllprint.server.catalogue.CatalogueOption;
import my.lllprint.server.catalogue.CatalogueOptionRepository;
import my.lllprint.server.catalogue.ChargedPer;
import my.lllprint.server.catalogue.OptionKind;
import my.lllprint.server.identity.StaffAccount;
import my.lllprint.server.identity.StaffRole;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Confirm order: the deposit is recorded, and the job, its stages, the invoice
 * and the first payment are made in one go (BUILD_PLAN step 1, board
 * canvas-F ConfirmOrder.html).
 *
 * <p>Needs MySQL 8, like every test built on {@link ApiTest}.
 *
 * <p>The order is ten pieces of EYELAT 170gsm with Sublimation: RM 28.00 plus
 * RM 2.00 a piece, so RM 300.00 in all. Today is 30 October 2026.
 */
class ConfirmingTheOrderTests extends ApiTest {

	@TestConfiguration
	static class ClockThatCanBeMoved {

		@Bean
		@Primary
		SendingTheQuotationTests.MovableClock clockForConfirming() {
			return new SendingTheQuotationTests.MovableClock(SendingTheQuotationTests.MovableClock.START);
		}

	}

	@Autowired
	private CatalogueOptionRepository options;

	@Autowired
	private SendingTheQuotationTests.MovableClock clock;

	private String token;

	private Long cloth;

	private Long sublimation;

	private Long sizeM;

	@BeforeEach
	void aShopWithItsStepsForSublimation() throws Exception {
		clock.backToTheStart();

		account("admin-confirm", StaffRole.ADMIN);
		token = signIn("admin-confirm");

		cloth = option(OptionKind.MATERIAL, "EYELAT 170gsm", 2800);
		sublimation = option(OptionKind.PRINTING_METHOD, "Sublimation", 200);
		sizeM = option(OptionKind.SIZE, "M", 0);

		step("Sublimation", 1, "Design");
		step("Sublimation", 2, "Print");
		step("Sublimation", 3, "Sew");
	}

	private Long option(OptionKind kind, String name, long priceSen) {
		return options.saveAndFlush(new CatalogueOption(shopId, kind, name, priceSen, ChargedPer.PIECE, 1)).id();
	}

	private void step(String printingMethod, int position, String label) {
		database.sql("INSERT INTO production_step (shop_id, printing_method, position, label) VALUES (?, ?, ?, ?)")
				.param(shopId).param(printingMethod).param(position).param(label).update();
	}

	/** Starts and types the ten-piece order, and hands back its id. Still a draft. */
	private Long aDraft() throws Exception {
		String started = server.perform(post("/api/v1/quotations")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"jobTitle\":\"TOTE BAG KEDAI KOPI 88\"}"))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		int at = started.indexOf("\"id\":") + 5;
		Long orderId = Long.parseLong(started.substring(at, started.indexOf(',', at)));

		server.perform(put("/api/v1/quotations/" + orderId)
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("""
						{"jobTitle":"TOTE BAG KEDAI KOPI 88","contactId":null,"dateWanted":null,
						"sourceNote":null,"shippingChargeSen":0,"onePriceOverrideSen":null,
						"specifications":[
						  {"kind":"material","catalogueOptionId":%d},
						  {"kind":"printing_method","catalogueOptionId":%d}],
						"garmentGroups":[{"neckOptionId":null,"sleeveOptionId":null,"note":null,
						  "sizes":[{"catalogueOptionId":%d,"quantity":10}]}],
						"charges":[],"version":0}""".formatted(cloth, sublimation, sizeM)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.grandTotalSen").value(30000));
		return orderId;
	}

	/** A draft, sent to the customer and good until the given day. */
	private Long aSentQuotation(String validUntil) throws Exception {
		Long orderId = aDraft();
		server.perform(post("/api/v1/quotations/" + orderId + "/send")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"validUntil\":\"" + validUntil + "\"}"))
				.andExpect(status().isOk());
		return orderId;
	}

	private org.springframework.test.web.servlet.ResultActions confirm(Long orderId, String body) throws Exception {
		return server.perform(post("/api/v1/quotations/" + orderId + "/confirm")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(body));
	}

	private static String deposit(long depositSen) {
		return """
				{"depositSen":%d,"method":"bank_transfer","dueDate":"2026-11-06",
				"notes":"Artwork confirmed on WhatsApp"}""".formatted(depositSen);
	}

	private long count(String table) {
		return database.sql("SELECT COUNT(*) FROM " + table + " WHERE shop_id = ?").param(shopId)
				.query(Long.class).single();
	}

	@Test
	void confirming_makes_the_job_its_stages_the_invoice_and_the_deposit() throws Exception {
		Long orderId = aSentQuotation("2026-11-15");

		confirm(orderId, deposit(15000))
				.andExpect(status().isCreated())
				// One order is one number: the job keeps the quotation's Q-0001.
				.andExpect(jsonPath("$.jobNumber").value("Q-0001"))
				.andExpect(jsonPath("$.dueDate").value("2026-11-06"))
				.andExpect(jsonPath("$.stages[0]").value("Design"))
				.andExpect(jsonPath("$.stages[2]").value("Sew"))
				.andExpect(jsonPath("$.invoiceNumber").value("INV-0001"))
				.andExpect(jsonPath("$.grandTotalSen").value(30000))
				.andExpect(jsonPath("$.paidSen").value(15000))
				.andExpect(jsonPath("$.balanceSen").value(15000))
				.andExpect(jsonPath("$.paymentState").value("part_paid"));

		assertThat(count("job")).isEqualTo(1);
		assertThat(count("job_stage")).isEqualTo(3);
		assertThat(count("invoice")).isEqualTo(1);
		assertThat(count("payment")).isEqualTo(1);

		// The deposit is dated today when no date is sent.
		assertThat(database.sql("SELECT paid_on FROM payment WHERE shop_id = ?").param(shopId)
				.query(String.class).single()).isEqualTo("2026-10-30");

		server.perform(get("/api/v1/quotations/" + orderId).header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.state").value("converted"));
	}

	@Test
	void a_deposit_of_nothing_makes_an_unpaid_invoice_and_no_payment() throws Exception {
		confirm(aSentQuotation("2026-11-15"), deposit(0))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.paymentState").value("unpaid"))
				.andExpect(jsonPath("$.balanceSen").value(30000));

		assertThat(count("payment")).isZero();
	}

	@Test
	void the_full_amount_makes_a_paid_invoice() throws Exception {
		confirm(aSentQuotation("2026-11-15"), deposit(30000))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.paymentState").value("paid"))
				.andExpect(jsonPath("$.balanceSen").value(0));
	}

	@Test
	void the_invoice_shows_in_the_documents_list() throws Exception {
		confirm(aSentQuotation("2026-11-15"), deposit(15000)).andExpect(status().isCreated());

		server.perform(get("/api/v1/invoices").header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].number").value("INV-0001"))
				.andExpect(jsonPath("$[0].quotationNumber").value("Q-0001"))
				.andExpect(jsonPath("$[0].jobTitle").value("TOTE BAG KEDAI KOPI 88"))
				.andExpect(jsonPath("$[0].services[0]").value("Sublimation"))
				.andExpect(jsonPath("$[0].issuedOn").value("2026-10-30"))
				.andExpect(jsonPath("$[0].paymentState").value("part_paid"));
	}

	@Test
	void an_expired_quotation_can_still_be_confirmed() throws Exception {
		Long orderId = aSentQuotation("2026-10-31");
		clock.moveOn(Duration.ofDays(5));
		token = signIn("admin-confirm"); // the old session ran out while the clock moved on

		confirm(orderId, """
				{"depositSen":0,"method":"cash","dueDate":"2026-11-11"}""")
				.andExpect(status().isCreated());
	}

	@Test
	void a_draft_cannot_be_confirmed() throws Exception {
		confirm(aDraft(), deposit(0))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.refusal").value("not_possible_now"));

		assertThat(count("job")).isZero();
	}

	@Test
	void confirming_twice_is_refused_and_makes_nothing_more() throws Exception {
		Long orderId = aSentQuotation("2026-11-15");
		confirm(orderId, deposit(15000)).andExpect(status().isCreated());

		confirm(orderId, deposit(15000))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.refusal").value("already_done"));

		assertThat(count("job")).isEqualTo(1);
		assertThat(count("invoice")).isEqualTo(1);
		assertThat(count("payment")).isEqualTo(1);
	}

	@Test
	void a_deposit_above_the_total_or_below_zero_is_refused() throws Exception {
		Long orderId = aSentQuotation("2026-11-15");

		confirm(orderId, deposit(30001))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.depositSen").exists());
		confirm(orderId, deposit(-1))
				.andExpect(status().isBadRequest());

		assertThat(count("job")).isZero();
	}

	@Test
	void an_unknown_method_or_a_past_due_date_is_refused() throws Exception {
		Long orderId = aSentQuotation("2026-11-15");

		confirm(orderId, """
				{"depositSen":0,"method":"cheque","dueDate":"2026-11-06"}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.method").exists());
		confirm(orderId, """
				{"depositSen":0,"method":"cash","dueDate":"2026-10-29"}""")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.dueDate").exists());
	}

	@Test
	void another_shops_quotation_is_not_found() throws Exception {
		Long orderId = aSentQuotation("2026-11-15");

		database.sql("INSERT INTO shop (name) VALUES ('Another shop')").update();
		Long otherShop = database.sql("SELECT id FROM shop ORDER BY id DESC LIMIT 1").query(Long.class).single();
		accounts.save(new StaffAccount(otherShop, "Other admin", "admin-other", null, passwords.encode(PASSWORD),
				StaffRole.ADMIN));
		String otherToken = signIn("admin-other");

		server.perform(post("/api/v1/quotations/" + orderId + "/confirm")
				.header("Authorization", "Bearer " + otherToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content(deposit(0)))
				.andExpect(status().isNotFound());
	}

	@Test
	void staff_cannot_confirm() throws Exception {
		Long orderId = aSentQuotation("2026-11-15");
		account("staff-confirm", StaffRole.STAFF);

		server.perform(post("/api/v1/quotations/" + orderId + "/confirm")
				.header("Authorization", "Bearer " + signIn("staff-confirm"))
				.contentType(MediaType.APPLICATION_JSON)
				.content(deposit(0)))
				.andExpect(status().isForbidden());
	}

}
