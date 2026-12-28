package my.lllprint.server.api;

import java.util.List;

import my.lllprint.server.identity.StaffService;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Settings, Staff (canvas-F Settings.html). The owner alone adds and changes staff. */
@RestController
@RequestMapping("/api/v1/staff")
public class StaffController {

	private final StaffService staff;

	private final CurrentAccount current;

	public StaffController(StaffService staff, CurrentAccount current) {
		this.staff = staff;
		this.current = current;
	}

	@GetMapping
	public List<PersonReply> list() {
		return staff.list(current.requireOwner()).stream().map(PersonReply::of).toList();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public PersonReply add(@RequestBody Typed request) {
		return PersonReply.of(staff.add(current.requireOwner(), request.toTyped()));
	}

	@PutMapping("/{id}")
	public PersonReply change(@PathVariable Long id, @RequestBody Typed request) {
		return PersonReply.of(staff.change(current.requireOwner(), id, request.toTyped()));
	}

	public record Typed(String name, String username, String phone, String password, String preset,
			boolean canSeePrices, List<String> permissions, Long version) {

		StaffService.Typed toTyped() {
			return new StaffService.Typed(name, username, phone, password, preset, canSeePrices, permissions, version);
		}

	}

	/** One person. "owner" is the shop's owner; everybody else is staff with a preset. Never the password. */
	public record PersonReply(Long id, String name, String username, String phone, String role, String preset,
			boolean canSeePrices, List<String> permissions, boolean active, Long version) {

		static PersonReply of(StaffService.Person person) {
			var account = person.account();
			boolean owner = account.role() == my.lllprint.server.identity.StaffRole.ADMIN;
			return new PersonReply(account.id(), account.name(), account.username(), account.phone(),
					owner ? "owner" : "staff", owner ? null : account.preset(), owner || account.canSeePrices(),
					person.permissions(), account.isActive(), account.version());
		}

	}

}
