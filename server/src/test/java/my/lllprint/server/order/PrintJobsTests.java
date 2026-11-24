package my.lllprint.server.order;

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
import org.springframework.test.web.servlet.ResultActions;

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
	private ContactRepository contacts;

	@Autowired
	private SendingTheQuotationTests.MovableClock clock;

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
		int at = confirmed.indexOf("\"jobId\":") + 8;
		jobId = Long.parseLong(confirmed.substring(at, confirmed.indexOf(',', at)));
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
	void the_delivery_box_falls_back_to_the_customers_current_address_when_none_was_saved_at_confirm()
			throws Exception {
		Contact customer = contacts.saveAndFlush(new Contact(shopId, "Cikgu Zaid", "0123456789", null, null, null));
		Long cloth = option(OptionKind.MATERIAL, "Cotton 180gsm", 2800);
		Long sizeM = option(OptionKind.SIZE, "S", 0);

		String started = send(post("/api/v1/quotations"), "{\"jobTitle\":\"Order with a late address\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		Long orderId = idIn(started);
		send(put("/api/v1/quotations/" + orderId), """
				{"jobTitle":"Order with a late address","contactId":%d,"dateWanted":null,
				"sourceNote":null,"shippingChargeSen":0,"onePriceOverrideSen":null,
				"specifications":[{"kind":"material","catalogueOptionId":%d}],
				"garmentGroups":[{"neckOptionId":null,"sleeveOptionId":null,"note":null,
				  "sizes":[{"catalogueOptionId":%d,"quantity":5}]}],
				"charges":[],"version":0}""".formatted(customer.id(), cloth, sizeM))
				.andExpect(status().isOk());
		send(post("/api/v1/quotations/" + orderId + "/send"), "{\"validUntil\":\"2026-11-15\"}")
				.andExpect(status().isOk());
		String confirmed = send(post("/api/v1/quotations/" + orderId + "/confirm"),
				"{\"depositSen\":0,\"method\":\"cash\",\"dueDate\":\"2026-11-06\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		int at = confirmed.indexOf("\"jobId\":") + 8;
		Long newJobId = Long.parseLong(confirmed.substring(at, confirmed.indexOf(',', at)));

		// The customer had no address at confirm time, so the job's own snapshot is empty.
		server.perform(get("/api/v1/jobs/" + newJobId).header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.customerAddress").doesNotExist());

		// Given one afterwards (V12: the shop learns it later).
		customer.change("Cikgu Zaid", "0123456789", null, "88 Jalan Melur, 43000 Kajang", null);
		contacts.flush();

		server.perform(get("/api/v1/jobs/" + newJobId).header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.customerAddress").value("88 Jalan Melur, 43000 Kajang"));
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
