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

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Print Jobs: the list, the stage buttons, the hand over, cancelling and Edit
 * job (BUILD_PLAN step 2, boards canvas-F Jobs.html, JobJourney.html,
 * EditJob.html).
 *
 * <p>Needs MySQL 8, like every test built on {@link ApiTest}. The job comes
 * from a confirmed ten-piece Sublimation order with the stages Design, Print
 * and Sew. Today is 30 October 2026.
 */
class PrintJobsTests extends ApiTest {

	@TestConfiguration
	static class ClockThatCanBeMoved {

		@Bean
		@Primary
		SendingTheQuotationTests.MovableClock clockForJobs() {
			return new SendingTheQuotationTests.MovableClock(SendingTheQuotationTests.MovableClock.START);
		}

	}

	@Autowired
	private CatalogueOptionRepository options;

	@Autowired
	private SendingTheQuotationTests.MovableClock clock;

	@Autowired
	private jakarta.persistence.EntityManager entityManager;

	private String token;

	private Long jobId;

	@BeforeEach
	void aConfirmedOrder() throws Exception {
		clock.backToTheStart();
		account("admin-jobs", StaffRole.ADMIN);
		token = signIn("admin-jobs");

		Long cloth = option(OptionKind.MATERIAL, "EYELAT 170gsm", 2800);
		Long sublimation = option(OptionKind.PRINTING_METHOD, "Sublimation", 200);
		Long neck = option(OptionKind.NECK, "Roundneck", 0);
		Long sizeM = option(OptionKind.SIZE, "M", 0);
		for (String[] step : new String[][] { { "1", "Design" }, { "2", "Print" }, { "3", "Sew" } }) {
			database.sql("INSERT INTO production_step (shop_id, printing_method, position, label) VALUES (?, ?, ?, ?)")
					.param(shopId).param("Sublimation").param(Integer.parseInt(step[0])).param(step[1]).update();
		}

		String started = send(post("/api/v1/quotations"), "{\"jobTitle\":\"JERSI FUTSAL MUSIM 2026\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		Long orderId = idIn(started);
		send(put("/api/v1/quotations/" + orderId), """
				{"jobTitle":"JERSI FUTSAL MUSIM 2026","contactId":null,"dateWanted":null,
				"sourceNote":null,"shippingChargeSen":0,"onePriceOverrideSen":null,
				"specifications":[
				  {"kind":"material","catalogueOptionId":%d},
				  {"kind":"printing_method","catalogueOptionId":%d}],
				"garmentGroups":[{"neckOptionId":%d,"sleeveOptionId":null,"note":null,
				  "sizes":[{"catalogueOptionId":%d,"quantity":10}]}],
				"charges":[],"version":0}""".formatted(cloth, sublimation, neck, sizeM))
				.andExpect(status().isOk());
		send(post("/api/v1/quotations/" + orderId + "/send"), "{\"validUntil\":\"2026-11-15\"}")
				.andExpect(status().isOk());
		String confirmed = send(post("/api/v1/quotations/" + orderId + "/confirm"),
				"{\"depositSen\":0,\"method\":\"cash\",\"dueDate\":\"2026-11-06\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		jobId = numberIn(confirmed, "\"jobId\":");
		invoiceId = numberIn(confirmed, "\"invoiceId\":");
	}

	private Long invoiceId;

	private static Long numberIn(String reply, String key) {
		int at = reply.indexOf(key) + key.length();
		int end = at;
		while (end < reply.length() && Character.isDigit(reply.charAt(end))) {
			end++;
		}
		return Long.parseLong(reply.substring(at, end));
	}

	/** A saved draft (five pieces) with this hand over and address. */
	private Long aSavedOrder(String handOver, String address) throws Exception {
		courierCloth = option(OptionKind.MATERIAL, "Cotton 180gsm", 2800);
		courierSize = option(OptionKind.SIZE, "S", 0);
		String started = send(post("/api/v1/quotations"), "{\"jobTitle\":\"Courier order\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		Long orderId = idIn(started);
		saveOrder(orderId, handOver, address, 0).andExpect(status().isOk());
		return orderId;
	}

	private Long courierCloth;

	private Long courierSize;

	private ResultActions saveOrder(Long orderId, String handOver, String address, long version) throws Exception {
		return send(put("/api/v1/quotations/" + orderId), """
				{"jobTitle":"Courier order","contactId":null,"dateWanted":null,
				"sourceNote":null,"shippingChargeSen":0,"onePriceOverrideSen":null,
				"specifications":[{"kind":"material","catalogueOptionId":%d}],
				"garmentGroups":[{"neckOptionId":null,"sleeveOptionId":null,"note":null,
				  "sizes":[{"catalogueOptionId":%d,"quantity":5}]}],
				"charges":[],"handOver":"%s","deliveryAddress":%s,"version":%d}"""
				.formatted(courierCloth, courierSize, handOver, address == null ? "null" : "\"" + address + "\"",
						version));
	}

	private Long option(OptionKind kind, String name, long priceSen) {
		return options.saveAndFlush(new CatalogueOption(shopId, kind, name, priceSen, ChargedPer.PIECE, 1)).id();
	}

	private static Long idIn(String reply) {
		int at = reply.indexOf("\"id\":") + 5;
		return Long.parseLong(reply.substring(at, reply.indexOf(',', at)));
	}

	private ResultActions send(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder request,
			String body) throws Exception {
		return server.perform(request.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private ResultActions press(String path) throws Exception {
		return server.perform(post("/api/v1/jobs/" + jobId + path).header("Authorization", "Bearer " + token));
	}

	private Long stageId(int index) throws Exception {
		String reply = server.perform(get("/api/v1/jobs/" + jobId).header("Authorization", "Bearer " + token))
				.andReturn().getResponse().getContentAsString();
		int stages = reply.indexOf("\"stages\":[");
		int at = stages;
		for (int i = 0; i <= index; i++) {
			at = reply.indexOf("\"id\":", at + 1);
		}
		return Long.parseLong(reply.substring(at + 5, reply.indexOf(',', at)));
	}

	@Test
	void the_job_shows_in_the_list_as_pending_with_the_quotations_rows() throws Exception {
		server.perform(get("/api/v1/jobs").header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].number").value("Q-0001"))
				.andExpect(jsonPath("$[0].group").value("pending"))
				.andExpect(jsonPath("$[0].stageNow").value("Order received"))
				.andExpect(jsonPath("$[0].services[0]").value("Sublimation"))
				.andExpect(jsonPath("$[0].pieces").value(10))
				.andExpect(jsonPath("$[0].rows[0].variant").value("Roundneck"))
				.andExpect(jsonPath("$[0].rows[0].size").value("M"))
				.andExpect(jsonPath("$[0].rowsTyped").value(false))
				.andExpect(jsonPath("$[0].stages.length()").value(3));
	}

	@Test
	void only_the_next_stage_can_start_and_the_start_records_who() throws Exception {
		press("/stages/" + stageId(1) + "/start")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.refusal").value("not_possible_now"));

		press("/stages/" + stageId(0) + "/start")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.group").value("production"))
				.andExpect(jsonPath("$.stageNow").value("Design"))
				.andExpect(jsonPath("$.stages[0].startedBy").value("Test admin-jobs"))
				.andExpect(jsonPath("$.stages[0].startedAt").value("2026-10-30T01:00:00Z"));

		// The next one waits until the one in progress is finished.
		press("/stages/" + stageId(1) + "/start").andExpect(status().isConflict());
		press("/stages/" + stageId(0) + "/finish")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.stages[0].finishedBy").value("Test admin-jobs"));
		press("/stages/" + stageId(1) + "/start").andExpect(status().isOk());
	}

	@Test
	void reopening_a_stage_puts_every_later_stage_back_to_waiting() throws Exception {
		press("/stages/" + stageId(0) + "/start");
		press("/stages/" + stageId(0) + "/finish");
		press("/stages/" + stageId(1) + "/start");

		press("/stages/" + stageId(0) + "/reopen")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.stageNow").value("Design"))
				.andExpect(jsonPath("$.stages[0].finishedAt").doesNotExist())
				.andExpect(jsonPath("$.stages[1].startedAt").doesNotExist());
	}

	@Test
	void hand_over_needs_every_stage_finished_then_completes_the_job() throws Exception {
		send(post("/api/v1/jobs/" + jobId + "/hand-over"), "{\"how\":\"collected\"}")
				.andExpect(status().isConflict());

		for (int i = 0; i < 3; i++) {
			press("/stages/" + stageId(i) + "/start");
			press("/stages/" + stageId(i) + "/finish");
		}

		// Money still due blocks the hand over, Sent out and Collected alike.
		send(post("/api/v1/jobs/" + jobId + "/hand-over"), "{\"how\":\"collected\"}")
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.message").value("RM 300.00 still due. Record the payment first."));
		send(post("/api/v1/jobs/" + jobId + "/hand-over"),
				"{\"how\":\"sent_out\",\"via\":\"J&T Express\",\"deliveryAddress\":\"12 Jalan Mawar\"}")
				.andExpect(status().isConflict());
		send(post("/api/v1/invoices/" + invoiceId + "/payments"),
				"{\"amountSen\":30000,\"method\":\"cash\",\"paidOn\":\"2026-10-30\"}")
				.andExpect(status().isCreated());

		send(post("/api/v1/jobs/" + jobId + "/hand-over"), "{\"how\":\"sent_out\",\"via\":\"Pos\"}")
				.andExpect(status().isBadRequest());

		// Sent out needs a delivery address; a blank one is refused.
		send(post("/api/v1/jobs/" + jobId + "/hand-over"),
				"{\"how\":\"sent_out\",\"via\":\"J&T Express\",\"deliveryAddress\":\"  \"}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.deliveryAddress").exists());

		send(post("/api/v1/jobs/" + jobId + "/hand-over"),
				"{\"how\":\"sent_out\",\"via\":\"J&T Express\",\"trackingNumber\":\"JT0012345678\","
						+ "\"deliveryAddress\":\"12 Jalan Mawar, 43000 Kajang\"}")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.deliveryAddress").value("12 Jalan Mawar, 43000 Kajang"))
				.andExpect(jsonPath("$.group").value("completed"))
				.andExpect(jsonPath("$.stageNow").value("Sent out · J&T Express"))
				.andExpect(jsonPath("$.trackingNumber").value("JT0012345678"));

		// A handed over job cannot move again until the hand over is re-opened.
		press("/stages/" + stageId(2) + "/start").andExpect(status().isConflict());
		press("/hand-over/reopen").andExpect(status().isOk()).andExpect(jsonPath("$.group").value("ready"));
	}

	@Test
	void restart_puts_every_stage_back_to_waiting() throws Exception {
		press("/stages/" + stageId(0) + "/start");

		press("/restart")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.group").value("pending"))
				.andExpect(jsonPath("$.stages[0].startedAt").doesNotExist());
	}

	@Test
	void a_cancelled_job_cannot_move() throws Exception {
		press("/cancel").andExpect(status().isOk()).andExpect(jsonPath("$.group").value("cancelled"));

		press("/stages/" + stageId(0) + "/start").andExpect(status().isConflict());
	}

	@Test
	void finish_reopen_hand_over_and_restart_each_leave_a_line_in_the_job_history() throws Exception {
		press("/stages/" + stageId(0) + "/start");
		press("/stages/" + stageId(0) + "/finish");
		clock.moveOn(java.time.Duration.ofMinutes(1));
		press("/stages/" + stageId(0) + "/reopen")
				// The stage's own done time is still cleared, as before.
				.andExpect(jsonPath("$.stages[0].finishedAt").doesNotExist());
		for (int i = 0; i < 3; i++) {
			press("/stages/" + stageId(i) + "/start");
			press("/stages/" + stageId(i) + "/finish");
		}
		send(post("/api/v1/invoices/" + invoiceId + "/payments"),
				"{\"amountSen\":30000,\"method\":\"cash\",\"paidOn\":\"2026-10-30\"}")
				.andExpect(status().isCreated());
		send(post("/api/v1/jobs/" + jobId + "/hand-over"), "{\"how\":\"collected\"}").andExpect(status().isOk());
		press("/hand-over/reopen").andExpect(status().isOk());
		send(post("/api/v1/jobs/" + jobId + "/hand-over"),
				"{\"how\":\"sent_out\",\"via\":\"Lalamove\",\"deliveryAddress\":\"1 Jalan Ujian\"}")
				.andExpect(status().isOk());
		press("/hand-over/reopen").andExpect(status().isOk());

		press("/restart")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.history.length()").value(10))
				.andExpect(jsonPath("$.history[0].kind").value("stage_finished"))
				.andExpect(jsonPath("$.history[0].stage").value("Design"))
				.andExpect(jsonPath("$.history[0].by").value("Test admin-jobs"))
				.andExpect(jsonPath("$.history[0].at").value("2026-10-30T01:00:00Z"))
				.andExpect(jsonPath("$.history[1].kind").value("stage_reopened"))
				.andExpect(jsonPath("$.history[1].stage").value("Design"))
				.andExpect(jsonPath("$.history[1].at").value("2026-10-30T01:01:00Z"))
				.andExpect(jsonPath("$.history[4].kind").value("stage_finished"))
				.andExpect(jsonPath("$.history[4].stage").value("Sew"))
				.andExpect(jsonPath("$.history[5].kind").value("collected"))
				.andExpect(jsonPath("$.history[5].stage").doesNotExist())
				.andExpect(jsonPath("$.history[6].kind").value("hand_over_reopened"))
				.andExpect(jsonPath("$.history[7].kind").value("sent_out"))
				.andExpect(jsonPath("$.history[8].kind").value("hand_over_reopened"))
				.andExpect(jsonPath("$.history[9].kind").value("restarted"))
				.andExpect(jsonPath("$.history[9].by").value("Test admin-jobs"));
	}

	@Test
	void cancelling_the_job_cancels_its_quotation_and_keeps_the_invoice_and_payments() throws Exception {
		send(post("/api/v1/invoices/" + invoiceId + "/payments"),
				"{\"amountSen\":10000,\"method\":\"cash\",\"paidOn\":\"2026-10-30\"}")
				.andExpect(status().isCreated());
		Long orderId = database.sql("SELECT quotation_id FROM job WHERE id = ?").param(jobId)
				.query(Long.class).single();

		press("/cancel")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.history[0].kind").value("cancelled"))
				.andExpect(jsonPath("$.history[0].by").value("Test admin-jobs"));

		server.perform(get("/api/v1/quotations/" + orderId).header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.state").value("cancelled"));
		assertThat(database.sql("SELECT cancelled_at IS NOT NULL FROM quotation WHERE id = ?").param(orderId)
				.query(Boolean.class).single()).isTrue();
		assertThat(database.sql("SELECT cancel_reason FROM quotation WHERE id = ?").param(orderId)
				.query(String.class).single()).isEqualTo("Job cancelled");
		String invoice = server.perform(get("/api/v1/invoices/" + invoiceId)
						.header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.jobCancelled").value(true))
				.andExpect(jsonPath("$.grandTotalSen").value(30000))
				.andExpect(jsonPath("$.paidSen").value(10000))
				.andExpect(jsonPath("$.payments.length()").value(1))
				.andReturn().getResponse().getContentAsString();

		server.perform(get("/api/v1/public/invoices/" + textIn(invoice, "\"publicToken\":\"")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.jobCancelled").value(true))
				.andExpect(jsonPath("$.paidSen").value(10000));
		server.perform(get("/api/v1/public/track/" + textIn(invoice, "\"trackingToken\":\"")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.cancelled").value(true))
				.andExpect(jsonPath("$.stageNow").value("Cancelled"))
				.andExpect(jsonPath("$.payment.paidSen").value(10000));
	}

	@Test
	void an_open_job_is_not_cancelled_on_the_invoice_or_the_tracking_page() throws Exception {
		String invoice = server.perform(get("/api/v1/invoices/" + invoiceId)
						.header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.jobCancelled").value(false))
				.andReturn().getResponse().getContentAsString();
		server.perform(get("/api/v1/public/track/" + textIn(invoice, "\"trackingToken\":\"")))
				.andExpect(jsonPath("$.cancelled").value(false));
		press("/stages/" + stageId(0) + "/start")
				// Starting a stage is not in the history; only the six steps are.
				.andExpect(jsonPath("$.history.length()").value(0));
	}

	@Test
	void v16_marks_the_quotation_of_a_job_cancelled_before_it_as_cancelled() throws Exception {
		Long orderId = database.sql("SELECT quotation_id FROM job WHERE id = ?").param(jobId)
				.query(Long.class).single();
		// Cancelled the old way: the job only, the quotation left on Order confirmed.
		database.sql("UPDATE job SET state = 'cancelled', cancelled_at = '2026-10-29 10:20:04' WHERE id = ?")
				.param(jobId).update();
		assertThat(stateAndCancelledAt(orderId)).containsExactly("converted", null);

		runTheUpdatesOf("V16__job_history.sql");
		assertThat(stateAndCancelledAt(orderId)).containsExactly("cancelled", "2026-10-29 10:20:04");
		assertThat(database.sql("SELECT cancel_reason FROM quotation WHERE id = ?").param(orderId)
				.query(String.class).single()).isEqualTo("Job cancelled");

		// Run again: nothing left to change.
		runTheUpdatesOf("V16__job_history.sql");
		assertThat(stateAndCancelledAt(orderId)).containsExactly("cancelled", "2026-10-29 10:20:04");
	}

	@Test
	void v16_leaves_the_quotation_of_an_open_job_alone() throws Exception {
		Long orderId = database.sql("SELECT quotation_id FROM job WHERE id = ?").param(jobId)
				.query(Long.class).single();

		runTheUpdatesOf("V16__job_history.sql");

		assertThat(stateAndCancelledAt(orderId)).containsExactly("converted", null);
	}

	private java.util.List<String> stateAndCancelledAt(Long orderId) {
		return database.sql("SELECT state, DATE_FORMAT(cancelled_at, '%Y-%m-%d %H:%i:%s') FROM quotation WHERE id = ?")
				.param(orderId)
				.query((row, at) -> java.util.Arrays.asList(row.getString(1), row.getString(2))).single();
	}

	private static String textIn(String reply, String key) {
		int at = reply.indexOf(key) + key.length();
		return reply.substring(at, reply.indexOf('"', at));
	}

	@Test
	void each_stage_has_its_own_target_date() throws Exception {
		send(put("/api/v1/jobs/" + jobId + "/stages/" + stageId(1) + "/target"), "{\"targetDate\":\"2026-11-03\"}")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.stages[1].targetDate").value("2026-11-03"));
	}

	@Test
	void edit_job_saves_the_names_and_numbers_and_leaves_the_invoice_alone() throws Exception {
		send(put("/api/v1/jobs/" + jobId), """
				{"jobTitle":"JERSI FUTSAL MUSIM 2026 (B)","dueDate":"2026-11-08","handoverPlan":"collect",
				"notes":"Name on back, 8 cm high","version":0,"rows":[
				  {"variant":"Roundneck","size":"M","quantity":1,"name":"AIMAN","number":"7"},
				  {"variant":"Roundneck","size":"M","quantity":10,"name":null,"number":null}]}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.jobTitle").value("JERSI FUTSAL MUSIM 2026 (B)"))
				.andExpect(jsonPath("$.dueDate").value("2026-11-08"))
				.andExpect(jsonPath("$.rowsTyped").value(true))
				.andExpect(jsonPath("$.rows[0].name").value("AIMAN"))
				.andExpect(jsonPath("$.pieces").value(11))
				.andExpect(jsonPath("$.orderPieces").value(10));

		server.perform(get("/api/v1/invoices").header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$[0].grandTotalSen").value(30000));
	}

	@Test
	void edit_job_from_an_old_copy_is_refused() throws Exception {
		String body = """
				{"jobTitle":"X","dueDate":"2026-11-08","version":%d,"rows":[
				  {"variant":"Roundneck","size":"M","quantity":10}]}""";
		send(put("/api/v1/jobs/" + jobId), body.formatted(0)).andExpect(status().isOk());

		send(put("/api/v1/jobs/" + jobId), body.formatted(0))
				.andExpect(status().isConflict())
				.andExpect(jsonPath("$.refusal").value("changed_by_someone_else"));
	}

	@Test
	void a_delivery_order_needs_its_address_to_send_and_confirm_copies_it_to_the_job() throws Exception {
		// A draft may leave the address empty.
		Long orderId = aSavedOrder("delivery", null);

		send(post("/api/v1/quotations/" + orderId + "/send"), "{\"validUntil\":\"2026-11-15\"}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.deliveryAddress").exists());

		Long version = numberIn(server.perform(get("/api/v1/quotations/" + orderId)
				.header("Authorization", "Bearer " + token)).andReturn().getResponse().getContentAsString(),
				"\"version\":");
		saveOrder(orderId, "delivery", "12 Jalan Mawar, 43000 Kajang", version)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.handOver").value("delivery"))
				.andExpect(jsonPath("$.deliveryAddress").value("12 Jalan Mawar, 43000 Kajang"));
		send(post("/api/v1/quotations/" + orderId + "/send"), "{\"validUntil\":\"2026-11-15\"}")
				.andExpect(status().isOk());

		String confirmed = send(post("/api/v1/quotations/" + orderId + "/confirm"),
				"{\"depositSen\":0,\"method\":\"cash\",\"dueDate\":\"2026-11-06\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();

		server.perform(get("/api/v1/jobs/" + numberIn(confirmed, "\"jobId\":"))
				.header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.handoverPlan").value("delivery"))
				.andExpect(jsonPath("$.deliveryAddress").value("12 Jalan Mawar, 43000 Kajang"))
				.andExpect(jsonPath("$.moneyDue").value(true));
	}

	@Test
	void the_quotation_says_collect_or_delivery_and_a_courier_counts_as_delivery() throws Exception {
		// The courier is chosen at Sent out; an older form naming one is kept as Delivery.
		Long orderId = aSavedOrder("lalamove", "88 Jalan Melur");
		Long version = numberIn(server.perform(get("/api/v1/quotations/" + orderId)
				.header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.handOver").value("delivery"))
				.andReturn().getResponse().getContentAsString(), "\"version\":");

		saveOrder(orderId, "by_boat", null, version)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.handOver").exists());
	}

	@Test
	void confirm_order_asks_for_the_address_when_a_sent_courier_order_has_none() throws Exception {
		// Sent before the address rule (an older quotation): the courier is set, the address is not.
		Long orderId = aSavedOrder("collect", null);
		send(post("/api/v1/quotations/" + orderId + "/send"), "{\"validUntil\":\"2026-11-15\"}")
				.andExpect(status().isOk());
		database.sql("UPDATE quotation SET hand_over = 'lalamove' WHERE id = ?").param(orderId).update();
		// The row was changed behind Hibernate's back; read it again from the database.
		entityManager.clear();

		send(post("/api/v1/quotations/" + orderId + "/confirm"),
				"{\"depositSen\":0,\"method\":\"cash\",\"dueDate\":\"2026-11-06\"}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.deliveryAddress").exists());

		String confirmed = send(post("/api/v1/quotations/" + orderId + "/confirm"),
				"{\"depositSen\":0,\"method\":\"cash\",\"dueDate\":\"2026-11-06\","
						+ "\"deliveryAddress\":\"88 Jalan Melur, Kuala Terengganu\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();

		server.perform(get("/api/v1/jobs/" + numberIn(confirmed, "\"jobId\":"))
				.header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.handoverPlan").value("lalamove"))
				.andExpect(jsonPath("$.deliveryAddress").value("88 Jalan Melur, Kuala Terengganu"));
	}

	@Test
	void an_old_quotation_whose_job_went_by_courier_says_delivery() throws Exception {
		// Made before Hand over existed (like Q-0024): the quotation never chose,
		// the job was sent out by J&T to an address.
		Long orderId = database.sql("SELECT quotation_id FROM job WHERE id = ?").param(jobId)
				.query(Long.class).single();
		database.sql("UPDATE quotation SET hand_over = NULL, delivery_address = NULL WHERE id = ?")
				.param(orderId).update();
		database.sql("UPDATE job SET handover_plan = NULL, handed_over_how = 'sent_out', "
				+ "handed_over_via = 'J&T Express', delivery_address = '9 Jalan Ujian' WHERE id = ?")
				.param(jobId).update();

		theOldHandOverFix();

		server.perform(get("/api/v1/quotations/" + orderId).header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.handOver").value("delivery"))
				.andExpect(jsonPath("$.deliveryAddress").value("9 Jalan Ujian"));
		// The job row is not changed.
		assertThat(database.sql("SELECT handover_plan FROM job WHERE id = ?").param(jobId)
				.query(String.class).list()).containsExactly((String) null);
	}

	@Test
	void the_old_hand_over_fix_keeps_a_chosen_hand_over_an_own_address_and_a_collected_job() throws Exception {
		Long orderId = database.sql("SELECT quotation_id FROM job WHERE id = ?").param(jobId)
				.query(Long.class).single();

		// Chosen Collect at shop stays, even though the job went by courier.
		database.sql("UPDATE quotation SET hand_over = 'collect', delivery_address = NULL WHERE id = ?")
				.param(orderId).update();
		database.sql("UPDATE job SET handover_plan = 'jt_express', delivery_address = 'Job address' WHERE id = ?")
				.param(jobId).update();
		theOldHandOverFix();
		assertThat(handOverAndAddress(orderId)).containsExactly("collect", null);

		// Never chosen, but the quotation has its own address: Delivery, own address kept.
		database.sql("UPDATE quotation SET hand_over = NULL, delivery_address = 'Own address' WHERE id = ?")
				.param(orderId).update();
		database.sql("UPDATE job SET handover_plan = 'lalamove' WHERE id = ?").param(jobId).update();
		theOldHandOverFix();
		assertThat(handOverAndAddress(orderId)).containsExactly("delivery", "Own address");

		// Never chosen and the job was collected: left as it is.
		database.sql("UPDATE quotation SET hand_over = NULL, delivery_address = NULL WHERE id = ?")
				.param(orderId).update();
		database.sql("UPDATE job SET handover_plan = 'collect', handed_over_how = 'collected' WHERE id = ?")
				.param(jobId).update();
		theOldHandOverFix();
		assertThat(handOverAndAddress(orderId)).containsExactly(null, null);
	}

	/** Runs V15 again on the rows this test set up (Flyway ran it once at start). */
	private void theOldHandOverFix() throws Exception {
		runTheUpdatesOf("V15__old_quotations_hand_over.sql");
	}

	/**
	 * Runs a migration's UPDATE statements again on the rows this test set up.
	 * Flyway ran the whole file once at start; a CREATE TABLE cannot run twice.
	 */
	private void runTheUpdatesOf(String file) throws Exception {
		String script = new String(new org.springframework.core.io.ClassPathResource(
				"db/migration/" + file).getInputStream().readAllBytes(),
				java.nio.charset.StandardCharsets.UTF_8);
		String withoutComments = script.lines().filter(line -> !line.strip().startsWith("--"))
				.collect(java.util.stream.Collectors.joining("\n"));
		for (String statement : withoutComments.split(";")) {
			if (statement.strip().startsWith("UPDATE")) {
				database.sql(statement).update();
			}
		}
		// The rows were changed behind Hibernate's back; read them again from the database.
		entityManager.clear();
	}

	private java.util.List<String> handOverAndAddress(Long orderId) {
		return database.sql("SELECT hand_over, delivery_address FROM quotation WHERE id = ?").param(orderId)
				.query((row, at) -> java.util.Arrays.asList(row.getString(1), row.getString(2))).single();
	}

	@Test
	void self_collect_needs_no_address_and_keeps_none() throws Exception {
		Long orderId = aSavedOrder("collect", "ignored for self collect");
		send(post("/api/v1/quotations/" + orderId + "/send"), "{\"validUntil\":\"2026-11-15\"}")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.deliveryAddress").doesNotExist());
	}

	@Test
	void with_no_collar_and_no_sleeve_the_rows_and_the_notes_say_garment_until_staff_type_their_own()
			throws Exception {
		Long cloth = option(OptionKind.MATERIAL, "Cotton 180gsm", 2800);
		Long sizeS = option(OptionKind.SIZE, "S", 0);
		String started = send(post("/api/v1/quotations"), "{\"jobTitle\":\"Plain tee\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		Long orderId = idIn(started);
		send(put("/api/v1/quotations/" + orderId), """
				{"jobTitle":"Plain tee","contactId":null,"dateWanted":null,
				"sourceNote":null,"shippingChargeSen":0,"onePriceOverrideSen":null,
				"specifications":[{"kind":"material","catalogueOptionId":%d}],
				"garmentGroups":[{"neckOptionId":null,"sleeveOptionId":null,"note":"Logo on the left chest",
				  "sizes":[{"catalogueOptionId":%d,"quantity":5}]}],
				"charges":[],"version":0}""".formatted(cloth, sizeS))
				.andExpect(status().isOk());
		send(post("/api/v1/quotations/" + orderId + "/send"), "{\"validUntil\":\"2026-11-15\"}")
				.andExpect(status().isOk());
		Long plainJob = numberIn(send(post("/api/v1/quotations/" + orderId + "/confirm"),
				"{\"depositSen\":0,\"method\":\"cash\",\"dueDate\":\"2026-11-06\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString(), "\"jobId\":");

		server.perform(get("/api/v1/jobs/" + plainJob).header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.rowsTyped").value(false))
				.andExpect(jsonPath("$.rows[0].variant").value("Garment"))
				.andExpect(jsonPath("$.rows[0].size").value("S"))
				.andExpect(jsonPath("$.rowNotes[0]").value("Garment: Logo on the left chest"));

		// A variant staff typed in Edit job is kept exactly as typed.
		send(put("/api/v1/jobs/" + plainJob), """
				{"jobTitle":"Plain tee","dueDate":"2026-11-06","handoverPlan":"collect","version":0,"rows":[
				  {"variant":"Standard","size":"S","quantity":5}]}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.rowsTyped").value(true))
				.andExpect(jsonPath("$.rows[0].variant").value("Standard"));
	}

	@Test
	void staff_with_no_boxes_ticked_read_jobs_for_the_dashboard_but_cannot_change_one() throws Exception {
		account("staff-jobs", StaffRole.STAFF);
		String staff = signIn("staff-jobs");

		// Staff always see the Dashboard's production numbers (BUILD_PLAN step 7).
		server.perform(get("/api/v1/jobs").header("Authorization", "Bearer " + staff))
				.andExpect(status().isOk());
		server.perform(post("/api/v1/jobs/" + jobId + "/cancel").header("Authorization", "Bearer " + staff))
				.andExpect(status().isForbidden());
	}

}
