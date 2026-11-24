package my.lllprint.server.identity;

import my.lllprint.server.ApiTest;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Staff and permissions (BUILD_PLAN step 7, boards canvas-F Settings.html
 * Staff tab, StaffDashboard.html, StaffJobs.html, AccessDenied.html). The
 * owner adds staff; each page of the grid is checked on the server, not only
 * hidden. Needs MySQL 8.
 */
class StaffAndPermissionsTests extends ApiTest {

	private String owner;

	@BeforeEach
	void theOwnerSignsIn() throws Exception {
		account("owner-staff", StaffRole.ADMIN);
		owner = signIn("owner-staff");
	}

	private ResultActions as(String token, MockHttpServletRequestBuilder request, String body) throws Exception {
		return server.perform(request.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	private String addStaff(String username, String preset, boolean prices, String permissions) throws Exception {
		as(owner, post("/api/v1/staff"), """
				{"name":"%s","username":"%s","phone":null,"password":"%s","preset":"%s",
				"canSeePrices":%s,"permissions":[%s]}""".formatted(username, username, PASSWORD, preset, prices,
				permissions))
				.andExpect(status().isCreated());
		return signIn(username, PASSWORD);
	}

	@Test
	void the_owner_adds_staff_and_sees_them_listed_after_the_owner() throws Exception {
		addStaff("hakim", "staff", false, "\"reminders:view\",\"print_jobs:view\",\"print_jobs:edit\"");

		server.perform(get("/api/v1/staff").header("Authorization", "Bearer " + owner))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].role").value("owner"))
				.andExpect(jsonPath("$[1].username").value("hakim"))
				.andExpect(jsonPath("$[1].preset").value("staff"))
				.andExpect(jsonPath("$[1].canSeePrices").value(false))
				.andExpect(jsonPath("$[1].permissions.length()").value(3))
				.andExpect(jsonPath("$[1].password").doesNotExist());
	}

	@Test
	void me_says_what_a_staff_member_may_open() throws Exception {
		String hakim = addStaff("hakim", "staff", false, "\"print_jobs:view\"");
		server.perform(get("/api/v1/me").header("Authorization", "Bearer " + hakim))
				.andExpect(jsonPath("$.admin").value(false))
				.andExpect(jsonPath("$.canSeePrices").value(false))
				.andExpect(jsonPath("$.permissions[0]").value("print_jobs:view"));
	}

	@Test
	void a_page_not_ticked_is_refused_by_the_server() throws Exception {
		String hakim = addStaff("hakim", "staff", false, "\"print_jobs:view\"");
		server.perform(get("/api/v1/contacts").header("Authorization", "Bearer " + hakim))
				.andExpect(status().isForbidden());
		server.perform(get("/api/v1/invoices").header("Authorization", "Bearer " + hakim))
				.andExpect(status().isForbidden());
		server.perform(get("/api/v1/settings").header("Authorization", "Bearer " + hakim))
				.andExpect(status().isForbidden());
		server.perform(get("/api/v1/staff").header("Authorization", "Bearer " + hakim))
				.andExpect(status().isForbidden());
	}

	@Test
	void reminders_without_prices_get_quotations_with_no_amounts() throws Exception {
		String hakim = addStaff("hakim", "staff", false, "\"reminders:view\"");
		as(owner, post("/api/v1/quotations"), "{\"jobTitle\":\"KEM PENGAKAP\"}").andExpect(status().isCreated());

		server.perform(get("/api/v1/quotations").header("Authorization", "Bearer " + hakim))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].jobTitle").value("KEM PENGAKAP"))
				.andExpect(jsonPath("$[0].grandTotalSen").value(0))
				.andExpect(jsonPath("$[0].workings.length()").value(0));
		// The invoices carry money, so Reminders' Unpaid tab is closed to them.
		server.perform(get("/api/v1/invoices").header("Authorization", "Bearer " + hakim))
				.andExpect(status().isForbidden());
	}

	@Test
	void the_admin_preset_with_prices_opens_documents_and_customers() throws Exception {
		String ina = addStaff("ina", "admin", true,
				"\"documents:view\",\"documents:add\",\"customers:view\",\"customers:add\"");
		as(ina, post("/api/v1/quotations"), "{\"jobTitle\":\"BAJU KELAB\"}").andExpect(status().isCreated());
		server.perform(get("/api/v1/invoices").header("Authorization", "Bearer " + ina))
				.andExpect(status().isOk());
		as(ina, post("/api/v1/contacts"), "{\"name\":\"Mei Ling\",\"phone\":\"016-228 4410\"}")
				.andExpect(status().isCreated());
	}

	@Test
	void a_username_is_one_person_and_a_short_password_is_refused() throws Exception {
		addStaff("hakim", "staff", false, "");
		as(owner, post("/api/v1/staff"), """
				{"name":"Hakim 2","username":"hakim","password":"%s","preset":"staff","canSeePrices":false,"permissions":[]}"""
				.formatted(PASSWORD)).andExpect(status().isBadRequest());
		as(owner, post("/api/v1/staff"), """
				{"name":"Ali","username":"ali","password":"short","preset":"staff","canSeePrices":false,"permissions":[]}""")
				.andExpect(status().isBadRequest());
	}

	@Test
	void the_owner_changes_a_staff_grid_and_the_next_request_follows_it() throws Exception {
		String hakim = addStaff("hakim", "staff", false, "");
		server.perform(get("/api/v1/contacts").header("Authorization", "Bearer " + hakim))
				.andExpect(status().isForbidden());

		String listed = server.perform(get("/api/v1/staff").header("Authorization", "Bearer " + owner))
				.andReturn().getResponse().getContentAsString();
		int at = listed.lastIndexOf("\"id\":") + 5;
		Long id = Long.parseLong(listed.substring(at, listed.indexOf(',', at)));
		as(owner, put("/api/v1/staff/" + id), """
				{"name":"hakim","username":"hakim","password":"","preset":"custom","canSeePrices":false,
				"permissions":["customers:view"],"version":0}""").andExpect(status().isOk());

		server.perform(get("/api/v1/contacts").header("Authorization", "Bearer " + hakim))
				.andExpect(status().isOk());
	}

}
