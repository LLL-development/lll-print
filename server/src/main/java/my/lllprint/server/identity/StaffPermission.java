package my.lllprint.server.identity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * One ticked box of a staff member's permission grid: a page (Reminders, Print
 * Jobs, Documents, Customers) and an action (view, add, edit, delete). No row,
 * no access (BUILD_PLAN step 7).
 */
@Entity
@Table(name = "staff_permission")
public class StaffPermission {

	public static final java.util.List<String> PAGES = java.util.List.of("reminders", "print_jobs", "documents", "customers");

	public static final java.util.List<String> ACTIONS = java.util.List.of("view", "add", "edit", "delete");

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "shop_id", nullable = false)
	private Long shopId;

	@Column(name = "staff_account_id", nullable = false)
	private Long staffAccountId;

	@Column(name = "page", nullable = false, length = 20)
	private String page;

	@Column(name = "action", nullable = false, length = 10)
	private String action;

	protected StaffPermission() {
		// for JPA
	}

	public StaffPermission(Long shopId, Long staffAccountId, String page, String action) {
		this.shopId = shopId;
		this.staffAccountId = staffAccountId;
		this.page = page;
		this.action = action;
	}

	public Long staffAccountId() {
		return staffAccountId;
	}

	public String page() {
		return page;
	}

	public String action() {
		return action;
	}

}
