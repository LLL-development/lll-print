package my.lllprint.server.identity;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import my.lllprint.server.api.Refusal;
import my.lllprint.server.api.Refused;

/**
 * Settings, Staff (canvas-F Settings.html): only the owner adds staff. Each
 * person signs in with their own username and sees only what is ticked.
 */
@Service
public class StaffService {

	public static final Set<String> PRESETS = Set.of("admin", "staff", "custom");

	private static final int SHORTEST_PASSWORD = 8;

	private final StaffAccountRepository accounts;

	private final StaffPermissionRepository permissions;

	private final PasswordEncoder passwords;

	public StaffService(StaffAccountRepository accounts, StaffPermissionRepository permissions,
			PasswordEncoder passwords) {
		this.accounts = accounts;
		this.permissions = permissions;
		this.passwords = passwords;
	}

	public record Person(StaffAccount account, List<String> permissions) {
	}

	public record Typed(String name, String username, String phone, String password, String preset,
			boolean canSeePrices, List<String> permissions, Long version) {
	}

	@Transactional(readOnly = true)
	public List<Person> list(AskingAccount owner) {
		List<Person> people = new ArrayList<>();
		for (StaffAccount account : accounts.findByShopIdOrderByNameAsc(owner.shopId())) {
			people.add(personOf(account));
		}
		// The owner first, as on the board.
		people.sort((one, other) -> Boolean.compare(other.account().role() == StaffRole.ADMIN,
				one.account().role() == StaffRole.ADMIN));
		return people;
	}

	@Transactional
	public Person add(AskingAccount owner, Typed typed) {
		String password = typed.password() == null ? "" : typed.password();
		if (password.length() < SHORTEST_PASSWORD) {
			throw new Refused(Refusal.INVALID, "Set a password of at least 8 characters.",
					Map.of("password", "At least 8 characters."));
		}
		Checked checked = check(owner, typed, null);
		StaffAccount account = new StaffAccount(owner.shopId(), checked.name(), checked.username(), null,
				passwords.encode(password), StaffRole.STAFF);
		account.staffDetails(checked.name(), checked.username(), tidy(typed.phone()), typed.preset(),
				typed.canSeePrices(), null);
		account = accounts.saveAndFlush(account);
		writeTheGrid(owner, account, checked.permissions());
		return personOf(account);
	}

	@Transactional
	public Person change(AskingAccount owner, Long id, Typed typed) {
		StaffAccount account = accounts.findById(id)
				.filter(found -> found.shopId().equals(owner.shopId()))
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "That person is not on this shop's staff."));
		if (account.role() == StaffRole.ADMIN) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "The owner's own account is not changed here.");
		}
		if (typed.version() == null || !typed.version().equals(account.version())) {
			throw new Refused(Refusal.CHANGED_BY_SOMEONE_ELSE,
					"Someone else changed this person. Open Settings again to see theirs.");
		}
		String password = typed.password() == null ? "" : typed.password();
		if (!password.isEmpty() && password.length() < SHORTEST_PASSWORD) {
			throw new Refused(Refusal.INVALID, "Set a password of at least 8 characters.",
					Map.of("password", "At least 8 characters."));
		}
		Checked checked = check(owner, typed, account.id());
		account.staffDetails(checked.name(), checked.username(), tidy(typed.phone()), typed.preset(),
				typed.canSeePrices(), password.isEmpty() ? null : passwords.encode(password));
		account = accounts.saveAndFlush(account);
		writeTheGrid(owner, account, checked.permissions());
		return personOf(account);
	}

	private record Checked(String name, String username, Set<String> permissions) {
	}

	private Checked check(AskingAccount owner, Typed typed, Long changing) {
		String name = tidy(typed.name());
		String username = tidy(typed.username());
		if (name == null || username == null) {
			throw new Refused(Refusal.INVALID, "Type the person's name and a username.",
					Map.of("name", "Type a name.", "username", "Type a username."));
		}
		if (!PRESETS.contains(typed.preset())) {
			throw new Refused(Refusal.INVALID, "Choose a role.", Map.of("preset", "Choose a role."));
		}
		accounts.findByShopIdAndUsername(owner.shopId(), username)
				.filter(found -> !found.id().equals(changing))
				.ifPresent(found -> {
					throw new Refused(Refusal.INVALID, "Someone already signs in with that username.",
							Map.of("username", "Choose another username."));
				});
		Set<String> ticked = new TreeSet<>();
		for (String box : typed.permissions() == null ? List.<String>of() : typed.permissions()) {
			String[] parts = box.split(":");
			if (parts.length != 2 || !StaffPermission.PAGES.contains(parts[0])
					|| !StaffPermission.ACTIONS.contains(parts[1])) {
				throw new Refused(Refusal.INVALID, "That is not a box on the grid.");
			}
			ticked.add(box);
		}
		return new Checked(name, username, ticked);
	}

	private void writeTheGrid(AskingAccount owner, StaffAccount account, Set<String> ticked) {
		permissions.deleteByStaffAccountId(account.id());
		permissions.flush();
		for (String box : ticked) {
			String[] parts = box.split(":");
			permissions.save(new StaffPermission(owner.shopId(), account.id(), parts[0], parts[1]));
		}
		permissions.flush();
	}

	private Person personOf(StaffAccount account) {
		List<String> ticked = permissions.findByStaffAccountId(account.id()).stream()
				.map(one -> one.page() + ":" + one.action()).sorted().toList();
		return new Person(account, ticked);
	}

	private static String tidy(String value) {
		if (value == null) {
			return null;
		}
		String tidied = value.strip();
		return tidied.isEmpty() ? null : tidied;
	}

}
