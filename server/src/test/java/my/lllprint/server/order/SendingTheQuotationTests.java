package my.lllprint.server.order;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;

import my.lllprint.server.ApiTest;
import my.lllprint.server.catalogue.CatalogueOption;
import my.lllprint.server.catalogue.CatalogueOptionRepository;
import my.lllprint.server.catalogue.ChargedPer;
import my.lllprint.server.catalogue.OptionKind;
import my.lllprint.server.contacts.Contact;
import my.lllprint.server.contacts.ContactRepository;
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
 * Sending the quotation to the customer, and the link the customer opens
 * (FR-2.3, FR-2.4, SEC-5, SEC-9a).
 *
 * <p>The real KEM PENGAKAP order is typed, sent, and then opened through the
 * link with no token at all, which is how a customer will actually see it.
 */
class SendingTheQuotationTests extends ApiTest {

	@Autowired
	private CatalogueOptionRepository options;

	@Autowired
	private ContactRepository contacts;

	@Autowired
	private MovableClock clock;

	/**
	 * A clock the test can move on, so that a quotation running past its
	 * validity date is tested by time passing rather than by editing the row
	 * behind the server's back.
	 */
	@TestConfiguration
	static class ClockThatCanBeMoved {

		@Bean
		@Primary
		MovableClock clockForThisTest() {
			return new MovableClock(MovableClock.START);
		}

	}

	static final class MovableClock extends Clock {

		/** 09:00 on 30 October 2026 in Kuala Lumpur. */
		static final Instant START = Instant.parse("2026-10-30T01:00:00Z");

		private Instant now;

		MovableClock(Instant now) {
			this.now = now;
		}

		void moveOn(Duration by) {
			this.now = this.now.plus(by);
		}

		/**
		 * One clock bean serves every test in this class, so a test that moved it
		 * on would otherwise leave the next one in the future. This is what makes
		 * each test start on the same day.
		 */
		void backToTheStart() {
			this.now = START;
		}

		@Override
		public Instant instant() {
			return this.now;
		}

		@Override
		public ZoneId getZone() {
			return ZoneId.of("UTC");
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}

	}

	private String token;

	private Long cloth;

	private Long sublimation;

	private Long collarZip;

	private Long longSleeve;

	private Long sizeM;

	@BeforeEach
	void aShopWithAnOrderReadyToSend() throws Exception {
		clock.backToTheStart();

		database.sql("UPDATE shop SET registration_number = 'SSM-123456', address = 'Kuala Terengganu', "
				+ "phone = '0123456789', colour_disclaimer = 'Colours may differ slightly from the screen.' "
				+ "WHERE id = ?").param(shopId).update();

		account("admin-send", StaffRole.ADMIN);
		token = signIn("admin-send");

		cloth = option(OptionKind.MATERIAL, "EYELAT 170gsm", 2800, ChargedPer.PIECE);
		sublimation = option(OptionKind.PRINTING_METHOD, "Sublimation", 200, ChargedPer.PIECE);
		collarZip = option(OptionKind.NECK, "Collar Zip", 300, ChargedPer.PIECE);
		longSleeve = option(OptionKind.SLEEVE, "Long sleeve", 400, ChargedPer.ORDER);
		sizeM = option(OptionKind.SIZE, "M", 0, ChargedPer.PIECE);
	}

	private Long option(OptionKind kind, String name, long priceSen, ChargedPer chargedPer) {
		return options.saveAndFlush(new CatalogueOption(shopId, kind, name, priceSen, chargedPer, 1)).id();
	}

	private Long startOrder(String jobTitle) throws Exception {
		String reply = server.perform(post("/api/v1/quotations")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"jobTitle\":\"" + jobTitle + "\"}"))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		int at = reply.indexOf("\"id\":") + 5;
		return Long.parseLong(reply.substring(at, reply.indexOf(',', at)));
	}

	private String groupJson(Long neckOptionId, Long sleeveOptionId, int small, int medium, int large,
			int extraLarge) {
		String neck = neckOptionId == null ? "null" : neckOptionId.toString();
		String sleeve = sleeveOptionId == null ? "null" : sleeveOptionId.toString();
		return """
				{"neckOptionId":%s,"sleeveOptionId":%s,"note":null,"sizes":[
				{"catalogueOptionId":%d,"quantity":%d},
				{"catalogueOptionId":%d,"quantity":%d},
				{"catalogueOptionId":%d,"quantity":%d},
				{"catalogueOptionId":%d,"quantity":%d}]}"""
				.formatted(neck, sleeve, sizeM, small, sizeM, medium, sizeM, large, sizeM, extraLarge);
	}

	/** KEM PENGAKAP: 55 helai, five garment groups, twenty size entries. */
	private String theRealOrder(Long contactId) {
		String contact = contactId == null ? "null" : contactId.toString();
		return """
				{"jobTitle":"KEM PENGAKAP","contactId":%s,"dateWanted":"2026-10-05",
				"sourceNote":"WhatsApp from Cikgu Rahim",
				"shippingChargeSen":0,"onePriceOverrideSen":null,
				"specifications":[
				  {"kind":"material","catalogueOptionId":%d},
				  {"kind":"printing_method","catalogueOptionId":%d}],
				"garmentGroups":[%s,%s,%s,%s,%s],
				"charges":[{"name":"Artwork setup","amountSen":5000,"chargedPer":"order"}],
				"version":0}"""
				.formatted(contact, cloth, sublimation,
						groupJson(collarZip, longSleeve, 3, 4, 2, 1),
						groupJson(null, longSleeve, 2, 5, 3, 1),
						groupJson(null, null, 3, 4, 3, 1),
						groupJson(null, null, 2, 5, 3, 1),
						groupJson(null, null, 3, 5, 3, 1));
	}

	/** Types the real order and hands back its id, ready to be sent. */
	private Long aTypedOrder() throws Exception {
		Contact customer = contacts.saveAndFlush(
				new Contact(shopId, "Cikgu Rahim", "0123456789", null, null, "pays late"));
		Long orderId = startOrder("KEM PENGAKAP");
		server.perform(put("/api/v1/quotations/" + orderId)
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(theRealOrder(customer.id())))
				.andExpect(status().isOk());
		return orderId;
	}

	private String send(Long orderId, String validUntil) throws Exception {
		return server.perform(post("/api/v1/quotations/" + orderId + "/send")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"validUntil\":\"" + validUntil + "\"}"))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
	}

	private String linkOf(String reply) {
		int at = reply.indexOf("\"publicToken\":\"") + 15;
		return reply.substring(at, reply.indexOf('"', at));
	}

	@Test
	void sending_sets_the_validity_date_and_makes_the_customers_link() throws Exception {
		Long orderId = aTypedOrder();

		String reply = send(orderId, "2026-11-15");

		assertThat(reply).contains("\"state\":\"sent\"").contains("\"validUntil\":\"2026-11-15\"");
		assertThat(linkOf(reply)).hasSizeGreaterThanOrEqualTo(40);
	}

	@Test
	void the_link_is_nothing_like_the_order_number_so_the_next_order_cannot_be_reached_from_it() throws Exception {
		String first = send(aTypedOrder(), "2026-11-15");
		String second = send(aTypedOrder(), "2026-11-15");

		assertThat(first).contains("\"number\":\"Q-0001\"");
		assertThat(second).contains("\"number\":\"Q-0002\"");
		assertThat(linkOf(first)).isNotEqualTo(linkOf(second)).doesNotContain("Q-000");
	}

	@Test
	void a_sent_order_can_no_longer_be_changed() throws Exception {
		Long orderId = aTypedOrder();
		send(orderId, "2026-11-15");

		// SEC-9a. What the customer was shown is frozen, and a change is a new
		// quotation rather than an edit (FR-2.7).
		server.perform(put("/api/v1/quotations/" + orderId)
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content(theRealOrder(null)))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.refusal").value("not_possible_now"));
	}

	@Test
	void sending_a_second_time_is_refused_because_the_customer_already_holds_the_first_link() throws Exception {
		Long orderId = aTypedOrder();
		send(orderId, "2026-11-15");

		server.perform(post("/api/v1/quotations/" + orderId + "/send")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"validUntil\":\"2026-11-20\"}"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.refusal").value("not_possible_now"));
	}

	@Test
	void a_validity_date_that_has_already_passed_is_refused() throws Exception {
		Long orderId = aTypedOrder();

		server.perform(post("/api/v1/quotations/" + orderId + "/send")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"validUntil\":\"2026-10-29\"}"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.refusal").value("invalid"))
				.andExpect(jsonPath("$.fields.validUntil").exists());
	}

	@Test
	void an_order_with_nothing_on_it_cannot_be_sent() throws Exception {
		Long orderId = startOrder("Nothing typed yet");

		server.perform(post("/api/v1/quotations/" + orderId + "/send")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"validUntil\":\"2026-11-15\"}"))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.refusal").value("not_possible_now"));
	}

	@Test
	void a_staff_account_cannot_send_a_quotation() throws Exception {
		Long orderId = aTypedOrder();
		account("factory-send", StaffRole.STAFF);
		String staffToken = signIn("factory-send");

		// Typing and sending an order is Admin's work, and no grant unlocks it
		// (D-A, FR-10.5).
		server.perform(post("/api/v1/quotations/" + orderId + "/send")
				.header("Authorization", "Bearer " + staffToken)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"validUntil\":\"2026-11-15\"}"))
				.andExpect(status().isForbidden());
	}

	@Test
	void the_customer_opens_the_link_with_no_sign_in_and_sees_one_thousand_seven_hundred_and_thirty_four_ringgit()
			throws Exception {
		String link = linkOf(send(aTypedOrder(), "2026-11-15"));

		// No Authorization header at all. This is the only address in the API
		// that answers without one (SEC-5).
		server.perform(get("/api/v1/public/quotations/" + link))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.number").value("Q-0001"))
				.andExpect(jsonPath("$.jobTitle").value("KEM PENGAKAP"))
				.andExpect(jsonPath("$.pieces").value(55))
				.andExpect(jsonPath("$.grandTotalSen").value(173400))
				.andExpect(jsonPath("$.validUntil").value("2026-11-15"))
				.andExpect(jsonPath("$.validityDatePassed").value(false))
				.andExpect(jsonPath("$.shop.name").value("KEM PENGAKAP test shop"))
				.andExpect(jsonPath("$.shop.registrationNumber").value("SSM-123456"))
				.andExpect(jsonPath("$.garmentGroups.length()").value(5))
				.andExpect(jsonPath("$.garmentGroups[0].sizes.length()").value(4))
				.andExpect(jsonPath("$.workings[0].what").value("EYELAT 170gsm"))
				.andExpect(jsonPath("$.charges[0].name").value("Artwork setup"));
	}

	@Test
	void the_customers_copy_never_carries_anything_written_for_the_shop() throws Exception {
		String link = linkOf(send(aTypedOrder(), "2026-11-15"));

		// Where the order came from, the customer's internal note, and the
		// version used for saving are all the shop's business (FR-2.4, FR-9.5).
		String seen = server.perform(get("/api/v1/public/quotations/" + link))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.sourceNote").doesNotExist())
				.andExpect(jsonPath("$.version").doesNotExist())
				.andExpect(jsonPath("$.publicToken").doesNotExist())
				.andExpect(jsonPath("$.contactId").doesNotExist())
				.andReturn().getResponse().getContentAsString();

		assertThat(seen).doesNotContain("WhatsApp from Cikgu Rahim").doesNotContain("pays late");
	}

	@Test
	void a_link_that_was_never_given_out_opens_nothing() throws Exception {
		send(aTypedOrder(), "2026-11-15");

		server.perform(get("/api/v1/public/quotations/not-a-real-link-at-all"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.refusal").value("not_found"));
	}

	@Test
	void an_order_that_was_never_sent_has_no_link_to_open() throws Exception {
		Long orderId = aTypedOrder();

		String reply = server.perform(get("/api/v1/quotations/" + orderId)
				.header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();

		assertThat(reply).contains("\"state\":\"draft\"").contains("\"publicToken\":null");
	}

	@Test
	void past_its_validity_date_the_link_still_answers_and_says_so() throws Exception {
		String link = linkOf(send(aTypedOrder(), "2026-11-15"));

		// Twenty days later, in the shop's own day (FR-2.3, NFR-2.3).
		clock.moveOn(Duration.ofDays(20));

		server.perform(get("/api/v1/public/quotations/" + link))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.validityDatePassed").value(true))
				// Passing the date deletes and changes nothing.
				.andExpect(jsonPath("$.grandTotalSen").value(173400));
	}

	@Test
	void another_shops_order_cannot_be_sent() throws Exception {
		database.sql("INSERT INTO shop (name) VALUES ('Another shop')").update();
		Long otherShop = database.sql("SELECT id FROM shop ORDER BY id DESC LIMIT 1").query(Long.class).single();
		database.sql("INSERT INTO quotation (shop_id, number, state, job_title) "
				+ "VALUES (?, 'Q-9001', 'draft', 'Their order')").param(otherShop).update();
		Long theirOrder = database.sql("SELECT id FROM quotation ORDER BY id DESC LIMIT 1")
				.query(Long.class).single();

		// Answered exactly like an order that does not exist, so nothing is
		// revealed (SEC-2).
		server.perform(post("/api/v1/quotations/" + theirOrder + "/send")
				.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON)
				.content("{\"validUntil\":\"2026-11-15\"}"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.refusal").value("not_found"));
	}

}
