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
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Customers and Customer history (BUILD_PLAN step 5, boards canvas-F
 * Contacts.html, CustomerHistory.html). Needs MySQL 8.
 *
 * <p>One customer with two quotations: a draft, and ten pieces at RM 30.00
 * confirmed with a RM 100.00 deposit.
 */
class CustomerHistoryTests extends ApiTest {

	@Autowired
	private CatalogueOptionRepository options;

	private String token;

	private Long customerId;

	@BeforeEach
	void aCustomerWithAConfirmedOrderAndADraft() throws Exception {
		account("admin-history", StaffRole.ADMIN);
		token = signIn("admin-history");

		Long cloth = options.saveAndFlush(new CatalogueOption(shopId, OptionKind.MATERIAL, "EYELAT 170gsm", 3000,
				ChargedPer.PIECE, 1)).id();
		Long sublimation = options.saveAndFlush(new CatalogueOption(shopId, OptionKind.PRINTING_METHOD, "Sublimation",
				0, ChargedPer.PIECE, 1)).id();
		Long sizeM = options.saveAndFlush(new CatalogueOption(shopId, OptionKind.SIZE, "M", 0, ChargedPer.PIECE, 1)).id();

		String customer = send(post("/api/v1/contacts"), "{\"name\":\"Pn. Aminah\",\"phone\":\"011-2345 0098\"}")
				.andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
		customerId = number(customer, "\"id\":");

		Long first = number(send(post("/api/v1/quotations"), "{\"jobTitle\":\"JERSI HARI SUKAN\"}")
				.andReturn().getResponse().getContentAsString(), "\"id\":");
		send(put("/api/v1/quotations/" + first), """
				{"jobTitle":"JERSI HARI SUKAN","contactId":%d,"dateWanted":null,"sourceNote":null,
				"shippingChargeSen":0,"onePriceOverrideSen":null,
				"specifications":[{"kind":"material","catalogueOptionId":%d},
				  {"kind":"printing_method","catalogueOptionId":%d}],
				"garmentGroups":[{"neckOptionId":null,"sleeveOptionId":null,"note":null,
				  "sizes":[{"catalogueOptionId":%d,"quantity":10}]}],
				"charges":[],"version":0}""".formatted(customerId, cloth, sublimation, sizeM))
				.andExpect(status().isOk());
		send(post("/api/v1/quotations/" + first + "/send"), "{\"validUntil\":\"2099-12-31\"}")
				.andExpect(status().isOk());
		send(post("/api/v1/quotations/" + first + "/confirm"),
				"{\"depositSen\":10000,\"method\":\"cash\",\"dueDate\":\"2099-12-31\"}")
				.andExpect(status().isCreated());

		Long second = number(send(post("/api/v1/quotations"), "{\"jobTitle\":\"BAJU KELAB\"}")
				.andReturn().getResponse().getContentAsString(), "\"id\":");
		send(put("/api/v1/quotations/" + second), """
				{"jobTitle":"BAJU KELAB","contactId":%d,"dateWanted":null,"sourceNote":null,
				"shippingChargeSen":0,"onePriceOverrideSen":null,"specifications":[],"garmentGroups":[],
				"charges":[],"version":0}""".formatted(customerId))
				.andExpect(status().isOk());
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

	@Test
	void the_list_shows_how_many_quotations_and_the_newest() throws Exception {
		server.perform(get("/api/v1/contacts").header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].quotations").value(2))
				.andExpect(jsonPath("$[0].latestJobTitle").value("BAJU KELAB"));
	}

	@Test
	void the_history_has_the_totals_the_quotations_the_invoice_and_the_deposit() throws Exception {
		server.perform(get("/api/v1/contacts/" + customerId + "/history").header("Authorization", "Bearer " + token))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.customer.name").value("Pn. Aminah"))
				.andExpect(jsonPath("$.totalInvoicedSen").value(30000))
				.andExpect(jsonPath("$.invoiceCount").value(1))
				.andExpect(jsonPath("$.outstandingSen").value(20000))
				.andExpect(jsonPath("$.orderCount").value(1))
				.andExpect(jsonPath("$.quotations.length()").value(2))
				.andExpect(jsonPath("$.quotations[1].state").value("converted"))
				.andExpect(jsonPath("$.quotations[1].pieces").value(10))
				.andExpect(jsonPath("$.quotations[1].services[0]").value("Sublimation"))
				.andExpect(jsonPath("$.invoices[0].paymentState").value("part_paid"))
				.andExpect(jsonPath("$.invoices[0].pieces").value(10))
				.andExpect(jsonPath("$.payments[0].amountSen").value(10000))
				.andExpect(jsonPath("$.payments[0].deposit").value(true));
	}

	@Test
	void staff_cannot_read_a_customers_history() throws Exception {
		account("staff-history", StaffRole.STAFF);
		String staff = signIn("staff-history");
		server.perform(get("/api/v1/contacts/" + customerId + "/history").header("Authorization", "Bearer " + staff))
				.andExpect(status().isForbidden());
	}

	@Test
	void a_customer_with_a_wrong_phone_or_email_is_refused_by_field() throws Exception {
		send(post("/api/v1/contacts"), "{\"name\":\" \",\"phone\":\"012-345 6789\"}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.name").exists());
		send(post("/api/v1/contacts"), "{\"name\":\"ZZ\",\"phone\":\"abc123\"}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.phone").value("Type a phone number, e.g. 012 345 6789."));
		send(post("/api/v1/contacts"), "{\"name\":\"ZZ\",\"phone\":\"0123\"}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.phone").exists());
		send(post("/api/v1/contacts"), "{\"name\":\"ZZ\",\"email\":\"not-an-email\"}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fields.email").value("Type an email like name@example.com."));
		send(post("/api/v1/contacts"), "{\"name\":\"ZZ\",\"phone\":\"+60 12-345 6789\",\"email\":\"a@b.my\"}")
				.andExpect(status().isCreated());
	}

}
