package my.lllprint.server.shop;

import my.lllprint.server.ApiTest;
import my.lllprint.server.identity.StaffRole;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Settings: Shop details, Production stages, Pricing rules (BUILD_PLAN step 6,
 * board canvas-F Settings.html). Owner only. Needs MySQL 8.
 */
class SettingsTests extends ApiTest {

	private String token;

	@BeforeEach
	void theOwnerSignsIn() throws Exception {
		account("owner-settings", StaffRole.ADMIN);
		token = signIn("owner-settings");
		database.sql("INSERT INTO catalogue_option (shop_id, kind, name, charged_per) VALUES (?, 'printing_method', 'DTF', 'piece')")
				.param(shopId).update();
	}

	private ResultActions send(MockHttpServletRequestBuilder request, String body) throws Exception {
		return server.perform(request.header("Authorization", "Bearer " + token)
				.contentType(MediaType.APPLICATION_JSON).content(body));
	}

	@Test
	void a_new_shop_offers_a_fifty_percent_deposit_and_lists_its_services() throws Exception {
		server.perform(get("/api/v1/settings").header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.depositPercent").value(50))
				.andExpect(jsonPath("$.services[0]").value("DTF"))
				.andExpect(jsonPath("$.stages.DTF.length()").value(0));
	}

	@Test
	void shop_details_are_saved_with_bank_details_and_terms() throws Exception {
		send(put("/api/v1/settings/shop"), """
				{"name":"LLL Print","registrationNumber":" ","phone":"012-345 6789","email":null,
				"address":"Kuala Terengganu","bankName":"Maybank","bankAccountName":"LLL Print Enterprise",
				"bankAccountNumber":"5621 0000 1234","terms":"No returns.","version":0}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.shop.registrationNumber").doesNotExist())
				.andExpect(jsonPath("$.shop.bankName").value("Maybank"))
				.andExpect(jsonPath("$.shop.terms").value("No returns."));
	}

	@Test
	void a_stale_shop_save_is_refused() throws Exception {
		send(put("/api/v1/settings/shop"), "{\"name\":\"LLL Print\",\"version\":7}")
				.andExpect(status().isConflict());
	}

	@Test
	void stages_are_saved_in_order_for_one_service() throws Exception {
		send(put("/api/v1/settings/stages"), "{\"service\":\"DTF\",\"labels\":[\"Printing\",\"Pressing\",\"Packing\"]}")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.stages.DTF[0]").value("Printing"))
				.andExpect(jsonPath("$.stages.DTF[2]").value("Packing"));
		send(put("/api/v1/settings/stages"), "{\"service\":\"DTF\",\"labels\":[\"Packing\"]}")
				.andExpect(jsonPath("$.stages.DTF.length()").value(1));
		send(put("/api/v1/settings/stages"), "{\"service\":\"DTF\",\"labels\":[\" \"]}")
				.andExpect(status().isBadRequest());
	}

	@Test
	void pricing_rules_keep_the_deposit_and_the_add_ons() throws Exception {
		send(put("/api/v1/settings/pricing"), """
				{"depositPercent":30,"rules":[
				 {"name":"Sleeveless/Singlet","priceSen":-200,"chargedPer":"piece","keywords":"singlet","lookIn":"any"},
				 {"name":"Add Name","priceSen":100,"chargedPer":"piece","keywords":"nama, name","lookIn":"notes"}]}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.depositPercent").value(30))
				.andExpect(jsonPath("$.rules.length()").value(2))
				.andExpect(jsonPath("$.rules[0].priceSen").value(-200))
				.andExpect(jsonPath("$.rules[1].lookIn").value("notes"));
		send(put("/api/v1/settings/pricing"), "{\"depositPercent\":101,\"rules\":[]}")
				.andExpect(status().isBadRequest());
		send(put("/api/v1/settings/pricing"),
				"{\"depositPercent\":50,\"rules\":[{\"name\":\"X\",\"priceSen\":1,\"chargedPer\":\"piece\",\"keywords\":\"x\",\"lookIn\":\"colour\"}]}")
				.andExpect(status().isBadRequest());
	}

	@Test
	void staff_cannot_open_settings_but_can_read_the_deposit() throws Exception {
		account("staff-settings", StaffRole.STAFF);
		String staff = signIn("staff-settings");
		server.perform(get("/api/v1/settings").header("Authorization", "Bearer " + staff))
				.andExpect(status().isForbidden());
		server.perform(put("/api/v1/settings/pricing").header("Authorization", "Bearer " + staff)
				.contentType(MediaType.APPLICATION_JSON).content("{\"depositPercent\":10,\"rules\":[]}"))
				.andExpect(status().isForbidden());
		server.perform(get("/api/v1/settings/deposit-percent").header("Authorization", "Bearer " + staff))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.depositPercent").value(50));
	}

}
