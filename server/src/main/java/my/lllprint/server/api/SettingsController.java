package my.lllprint.server.api;

import java.util.List;
import java.util.Map;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import my.lllprint.server.shop.SettingsService;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Settings, canvas-F Settings.html: Shop details, Production stages and
 * Pricing rules. Only the shop's owner opens Settings; until accounts have an
 * owner (build step 7) that is the admin account.
 */
@RestController
@RequestMapping("/api/v1/settings")
public class SettingsController {

	private final SettingsService settings;

	private final CurrentAccount current;

	public SettingsController(SettingsService settings, CurrentAccount current) {
		this.settings = settings;
		this.current = current;
	}

	@GetMapping
	public SettingsReply read() {
		return SettingsReply.of(settings.read(current.requireOwner()));
	}

	/** The deposit % Confirm order offers first. Anybody signed in may read it. */
	@GetMapping("/deposit-percent")
	public Map<String, Integer> depositPercent() {
		return Map.of("depositPercent", settings.depositPercent(current.get()));
	}

	@PutMapping("/shop")
	public SettingsReply saveShop(@Valid @RequestBody ShopDetails request) {
		return SettingsReply.of(settings.saveShop(current.requireOwner(), new SettingsService.ShopDetails(
				request.name(), request.registrationNumber(), request.phone(), request.email(), request.address(),
				request.bankName(), request.bankAccountName(), request.bankAccountNumber(), request.terms(),
				request.version())));
	}

	@PutMapping("/stages")
	public SettingsReply saveStages(@Valid @RequestBody Stages request) {
		return SettingsReply.of(settings.saveStages(current.requireOwner(), request.service(), request.labels()));
	}

	@PutMapping("/pricing")
	public SettingsReply savePricing(@Valid @RequestBody Pricing request) {
		return SettingsReply.of(settings.savePricing(current.requireOwner(), request.depositPercent(),
				request.rules().stream().map(rule -> new SettingsService.Rule(rule.name(), rule.priceSen(),
						rule.chargedPer(), rule.keywords(), rule.lookIn())).toList()));
	}

	public record ShopDetails(
			@NotBlank(message = "Type the shop's name.") @Size(max = 200) String name,
			@Size(max = 50) String registrationNumber,
			@Size(max = 40) String phone,
			@Size(max = 254) String email,
			@Size(max = 500) String address,
			@Size(max = 100) String bankName,
			@Size(max = 200) String bankAccountName,
			@Size(max = 50) String bankAccountNumber,
			@Size(max = 2000) String terms,
			long version) {
	}

	public record Stages(
			@NotBlank(message = "Choose a service.") @Size(max = 200) String service,
			@NotNull List<@Size(max = 200) String> labels) {
	}

	public record Rule(@Size(max = 200) String name, long priceSen, String chargedPer,
			@Size(max = 500) String keywords, String lookIn) {
	}

	public record Pricing(int depositPercent, @NotNull List<Rule> rules) {
	}

	public record ShopReply(String name, String registrationNumber, String phone, String email, String address,
			String bankName, String bankAccountName, String bankAccountNumber, String terms, Long version) {
	}

	public record SettingsReply(ShopReply shop, int depositPercent, List<String> services,
			Map<String, List<String>> stages, List<SettingsService.Rule> rules) {

		static SettingsReply of(SettingsService.Settings found) {
			var shop = found.shop();
			return new SettingsReply(new ShopReply(shop.name(), shop.registrationNumber(), shop.phone(), shop.email(),
					shop.address(), shop.bankName(), shop.bankAccountName(), shop.bankAccountNumber(), shop.terms(),
					shop.version()), shop.depositPercent(), found.services(), found.stages(), found.rules());
		}

	}

}
