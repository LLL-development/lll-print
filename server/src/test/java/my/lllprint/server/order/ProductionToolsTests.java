package my.lllprint.server.order;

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
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Artwork, Job sheet and Assign staff (BUILD_PLAN step 4, boards canvas-F
 * Artwork.html, JobSheet.html, AssignStaff.html). Needs MySQL 8.
 *
 * <p>One confirmed job of ten pieces with two stages, Print and Pack.
 */
class ProductionToolsTests extends ApiTest {

	@Autowired
	private CatalogueOptionRepository options;

	private String token;

	private Long jobId;

	private StaffAccount hakim;

	@BeforeEach
	void aConfirmedJob() throws Exception {
		account("admin-tools", StaffRole.ADMIN);
		hakim = account("hakim-tools", StaffRole.STAFF);
		token = signIn("admin-tools");

		Long cloth = options.saveAndFlush(new CatalogueOption(shopId, OptionKind.MATERIAL, "Microfibre Eyelet", 3700,
				ChargedPer.PIECE, 1)).id();
		Long dtf = options.saveAndFlush(new CatalogueOption(shopId, OptionKind.PRINTING_METHOD, "DTF", 0,
				ChargedPer.PIECE, 1)).id();
		Long sizeM = options.saveAndFlush(new CatalogueOption(shopId, OptionKind.SIZE, "M", 0, ChargedPer.PIECE, 1)).id();
		for (String[] step : new String[][] { { "1", "Print" }, { "2", "Pack" } }) {
			database.sql("INSERT INTO production_step (shop_id, printing_method, position, label) VALUES (?, 'DTF', ?, ?)")
					.param(shopId).param(Integer.parseInt(step[0])).param(step[1]).update();
		}

		Long orderId = number(send(post("/api/v1/quotations"), "{\"jobTitle\":\"TOTE BAG\"}")
				.andReturn().getResponse().getContentAsString(), "\"id\":");
		send(put("/api/v1/quotations/" + orderId), """
				{"jobTitle":"TOTE BAG","contactId":null,"dateWanted":null,"sourceNote":null,
				"shippingChargeSen":0,"onePriceOverrideSen":null,
				"specifications":[{"kind":"material","catalogueOptionId":%d},
				  {"kind":"printing_method","catalogueOptionId":%d}],
				"garmentGroups":[{"neckOptionId":null,"sleeveOptionId":null,"note":null,
				  "sizes":[{"catalogueOptionId":%d,"quantity":10}]}],
				"charges":[],"version":0}""".formatted(cloth, dtf, sizeM)).andExpect(status().isOk());
		send(post("/api/v1/quotations/" + orderId + "/send"), "{\"validUntil\":\"2099-12-31\"}")
				.andExpect(status().isOk());
		String confirmed = send(post("/api/v1/quotations/" + orderId + "/confirm"),
				"{\"depositSen\":0,\"method\":\"cash\",\"dueDate\":\"2099-12-31\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		jobId = number(confirmed, "\"jobId\":");
	}

	private static Long number(String reply, String key) {
		int at = reply.indexOf(key) + key.length();
		int end = at;
		while (end < reply.length() && Character.isDigit(reply.charAt(end))) {
			end++;
		}
		return Long.parseLong(reply.substring(at, end));
	}

	private ResultActions send(MockHttpServletRequestBuilder request, String body) throws Exception {
		return server.perform(request.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private ResultActions upload(String kind, String name, byte[] bytes) throws Exception {
		return server.perform(multipart("/api/v1/jobs/" + jobId + "/files")
				.file(new MockMultipartFile("file", name, "image/png", bytes))
				.param("kind", kind)
				.header("Authorization", "Bearer " + token));
	}

	@Test
	void the_job_sheet_gets_the_material() throws Exception {
		server.perform(get("/api/v1/jobs/" + jobId).header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.material").value("Microfibre Eyelet"))
				.andExpect(jsonPath("$.stages[0].assignedTo").doesNotExist());
	}

	@Test
	void a_mockup_is_kept_read_back_and_removed() throws Exception {
		String added = upload("mockup", "mockup-depan.png", new byte[] { 1, 2, 3 })
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.fileName").value("mockup-depan.png"))
				.andExpect(jsonPath("$.sizeBytes").value(3))
				.andReturn().getResponse().getContentAsString();
		Long fileId = number(added, "\"id\":");

		server.perform(get("/api/v1/jobs/" + jobId + "/files").header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].kind").value("mockup"));
		server.perform(get("/api/v1/jobs/" + jobId + "/files/" + fileId).header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(content().bytes(new byte[] { 1, 2, 3 }));
		server.perform(delete("/api/v1/jobs/" + jobId + "/files/" + fileId).header("Authorization", "Bearer " + token))
				.andExpect(status().isNoContent());
		server.perform(get("/api/v1/jobs/" + jobId + "/files").header("Authorization", "Bearer " + token))
				.andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void a_mockup_must_be_a_picture_and_a_print_file_takes_a_pdf() throws Exception {
		upload("mockup", "design.pdf", new byte[] { 1 }).andExpect(status().isBadRequest());
		upload("print", "jersi.pdf", new byte[] { 1 }).andExpect(status().isCreated());
		upload("other", "x.png", new byte[] { 1 }).andExpect(status().isBadRequest());
	}

	@Test
	void one_stage_or_the_whole_job_can_be_assigned_and_open_jobs_are_counted() throws Exception {
		String job = server.perform(get("/api/v1/jobs/" + jobId).header("Authorization", "Bearer " + token))
				.andReturn().getResponse().getContentAsString();
		Long firstStage = number(job, "\"stages\":[{\"id\":");

		send(put("/api/v1/jobs/" + jobId + "/assign"), "{\"stageId\":%d,\"staffAccountId\":%d}".formatted(firstStage, hakim.id()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.stages[0].assignedTo").value("Test hakim-tools"))
				.andExpect(jsonPath("$.stages[1].assignedTo").doesNotExist());
		send(put("/api/v1/jobs/" + jobId + "/assign"), "{\"stageId\":null,\"staffAccountId\":%d}".formatted(hakim.id()))
				.andExpect(jsonPath("$.stages[1].assignedTo").value("Test hakim-tools"));

		server.perform(get("/api/v1/jobs/staff-choices").header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.name == 'Test hakim-tools')].openJobs").value(1));

		send(put("/api/v1/jobs/" + jobId + "/assign"), "{\"stageId\":null,\"staffAccountId\":null}")
				.andExpect(jsonPath("$.stages[0].assignedTo").doesNotExist());
		send(put("/api/v1/jobs/" + jobId + "/assign"), "{\"stageId\":null,\"staffAccountId\":999999}")
				.andExpect(status().isNotFound());
	}

	@Test
	void staff_cannot_upload_or_assign_yet() throws Exception {
		String staff = signIn("hakim-tools");
		server.perform(put("/api/v1/jobs/" + jobId + "/assign").header("Authorization", "Bearer " + staff)
				.contentType(MediaType.APPLICATION_JSON).content("{\"stageId\":null,\"staffAccountId\":null}"))
				.andExpect(status().isForbidden());
	}

}
