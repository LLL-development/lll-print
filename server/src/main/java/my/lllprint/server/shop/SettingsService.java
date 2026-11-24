package my.lllprint.server.shop;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import my.lllprint.server.api.Refusal;
import my.lllprint.server.api.Refused;
import my.lllprint.server.identity.AskingAccount;

/**
 * Settings (canvas-F Settings.html): Shop details, Production stages and
 * Pricing rules.
 *
 * <p>Stages are kept per service by its name, the way Confirm order already
 * reads them, and are COPIED into a job when it is made, so saving them here
 * never changes a job that already exists.
 */
@Service
public class SettingsService {

	public static final Set<String> LOOK_IN = Set.of("any", "variant", "size", "notes", "material");

	private final ShopRepository shops;

	private final JdbcClient database;

	public SettingsService(ShopRepository shops, JdbcClient database) {
		this.shops = shops;
		this.database = database;
	}

	public record Rule(String name, long priceSen, String chargedPer, String keywords, String lookIn) {
	}

	public record Settings(Shop shop, List<String> services, Map<String, List<String>> stages, List<Rule> rules) {
	}

	@Transactional(readOnly = true)
	public Settings read(AskingAccount account) {
		Shop shop = theShop(account);
		List<String> services = database.sql("""
				SELECT name FROM catalogue_option
				WHERE shop_id = ? AND kind = 'printing_method' AND offered
				ORDER BY sort_order, id""")
				.param(account.shopId()).query(String.class).list();

		Map<String, List<String>> stages = new LinkedHashMap<>();
		for (String service : services) {
			stages.put(service, new ArrayList<>());
		}
		database.sql("SELECT printing_method, label FROM production_step WHERE shop_id = ? ORDER BY position")
				.param(account.shopId())
				.query((row, at) -> Map.entry(row.getString(1), row.getString(2)))
				.list()
				.forEach(step -> stages.computeIfAbsent(step.getKey(), key -> new ArrayList<>()).add(step.getValue()));

		return new Settings(shop, services, stages, rules(account));
	}

	/** The deposit % Confirm order offers first. Anybody signed in may read it. */
	@Transactional(readOnly = true)
	public int depositPercent(AskingAccount account) {
		return theShop(account).depositPercent();
	}

	public record ShopDetails(String name, String registrationNumber, String phone, String email, String address,
			String bankName, String bankAccountName, String bankAccountNumber, String terms, long version) {
	}

	@Transactional
	public Settings saveShop(AskingAccount account, ShopDetails asked) {
		Shop shop = theShop(account);
		if (!shop.version().equals(asked.version())) {
			throw new Refused(Refusal.CHANGED_BY_SOMEONE_ELSE,
					"Someone else changed the shop details. Open Settings again to see theirs.");
		}
		String name = tidy(asked.name());
		if (name == null) {
			throw new Refused(Refusal.INVALID, "The shop needs a name.", Map.of("name", "Type the shop's name."));
		}
		shop.details(name, tidy(asked.registrationNumber()), tidy(asked.phone()), tidy(asked.email()),
				tidy(asked.address()), tidy(asked.bankName()), tidy(asked.bankAccountName()),
				tidy(asked.bankAccountNumber()), tidy(asked.terms()));
		shops.saveAndFlush(shop);
		return read(account);
	}

	@Transactional
	public Settings saveStages(AskingAccount account, String service, List<String> labels) {
		List<String> tidied = new ArrayList<>();
		for (String label : labels) {
			String one = tidy(label);
			if (one == null) {
				throw new Refused(Refusal.INVALID, "Every stage needs a name.", Map.of("labels", "Type a name."));
			}
			tidied.add(one);
		}
		database.sql("DELETE FROM production_step WHERE shop_id = ? AND printing_method = ?")
				.param(account.shopId()).param(service).update();
		for (int at = 0; at < tidied.size(); at++) {
			database.sql("INSERT INTO production_step (shop_id, printing_method, position, label) VALUES (?, ?, ?, ?)")
					.param(account.shopId()).param(service).param(at + 1).param(tidied.get(at)).update();
		}
		return read(account);
	}

	@Transactional
	public Settings savePricing(AskingAccount account, int depositPercent, List<Rule> rules) {
		if (depositPercent < 0 || depositPercent > 100) {
			throw new Refused(Refusal.INVALID, "The deposit is a % from 0 to 100.",
					Map.of("depositPercent", "Type 0 to 100."));
		}
		for (Rule rule : rules) {
			if (tidy(rule.name()) == null || tidy(rule.keywords()) == null) {
				throw new Refused(Refusal.INVALID, "Every add-on needs a name and at least one keyword.",
						Map.of("rules", "Type a name and keywords."));
			}
			if (!Set.of("piece", "order").contains(rule.chargedPer()) || !LOOK_IN.contains(rule.lookIn())) {
				throw new Refused(Refusal.INVALID, "Choose how the add-on is charged and where to look.",
						Map.of("rules", "Choose from the list."));
			}
		}
		Shop shop = theShop(account);
		shop.depositPercent(depositPercent);
		shops.saveAndFlush(shop);

		database.sql("DELETE FROM addon_rule WHERE shop_id = ?").param(account.shopId()).update();
		for (int at = 0; at < rules.size(); at++) {
			Rule rule = rules.get(at);
			database.sql("""
					INSERT INTO addon_rule (shop_id, position, name, price_sen, charged_per, keywords, look_in)
					VALUES (?, ?, ?, ?, ?, ?, ?)""")
					.param(account.shopId()).param(at + 1).param(tidy(rule.name())).param(rule.priceSen())
					.param(rule.chargedPer()).param(tidy(rule.keywords())).param(rule.lookIn()).update();
		}
		return read(account);
	}

	private List<Rule> rules(AskingAccount account) {
		return database.sql("""
				SELECT name, price_sen, charged_per, keywords, look_in FROM addon_rule
				WHERE shop_id = ? ORDER BY position""")
				.param(account.shopId())
				.query((row, at) -> new Rule(row.getString(1), row.getLong(2), row.getString(3), row.getString(4),
						row.getString(5)))
				.list();
	}

	private Shop theShop(AskingAccount account) {
		return shops.findById(account.shopId())
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "This shop is not set up."));
	}

	private static String tidy(String value) {
		if (value == null) {
			return null;
		}
		String tidied = value.strip();
		return tidied.isEmpty() ? null : tidied;
	}

}
