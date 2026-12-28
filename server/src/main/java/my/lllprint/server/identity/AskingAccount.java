package my.lllprint.server.identity;

import java.util.Collections;
import java.util.Set;

/**
 * Who is asking, and what they may do, as read from the database on this
 * request.
 *
 * <p>Nothing here comes from the browser. The token says who, and nothing more;
 * the role, the shop and the grants are all read from the account's own rows
 * every single time (SEC-2, D-AF).
 */
public record AskingAccount(
		Long accountId,
		Long shopId,
		Long sessionId,
		String name,
		String username,
		StaffRole role,
		Set<GrantAction> grants,
		/** Staff: the ticked boxes as "page:action", e.g. "print_jobs:edit". */
		Set<String> permissions,
		boolean canSeePrices,
		String preset) {

	public AskingAccount {
		grants = grants == null ? Set.of() : Collections.unmodifiableSet(Set.copyOf(grants));
		permissions = permissions == null ? Set.of() : Collections.unmodifiableSet(Set.copyOf(permissions));
	}

	/** The older shape, for an account with no permission grid. */
	public AskingAccount(Long accountId, Long shopId, Long sessionId, String name, String username, StaffRole role,
			Set<GrantAction> grants) {
		this(accountId, shopId, sessionId, name, username, role, grants, Set.of(), false, null);
	}

	/** The owner may open every page; staff only the boxes ticked for them. */
	public boolean mayOpen(String page, String action) {
		return isAdmin() || permissions.contains(page + ":" + action);
	}

	/** The owner always sees prices; staff only with "Can see prices". */
	public boolean seesPrices() {
		return isAdmin() || canSeePrices;
	}

	public boolean isAdmin() {
		return role == StaffRole.ADMIN;
	}

	/**
	 * Whether this account may take one of the eleven granted actions.
	 *
	 * <p>Admin may take all of them. A Staff account may take the ones Admin has
	 * ticked. This never unlocks an action that is Admin alone, which is a
	 * separate question and FR-10.3 says no grant ever overrides it.
	 */
	public boolean may(GrantAction action) {
		return isAdmin() || grants.contains(action);
	}

}
