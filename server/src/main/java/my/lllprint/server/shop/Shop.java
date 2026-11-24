package my.lllprint.server.shop;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/**
 * The shop itself: its own details, as they appear on anything a customer sees
 * (FR-13).
 *
 * <p>Read only for now. The screen that changes these belongs to module 2, and
 * the addresses for it are in SDD section 6 under the shop's own settings.
 *
 * <p>One shop is the scope and many shops is the direction, so every other
 * record names its shop and nothing is ever read without one (D-M, SEC-2).
 */
@Entity
@Table(name = "shop")
public class Shop {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "name", nullable = false, length = 200)
	private String name;

	/** The SSM number (FR-13.1). */
	@Column(name = "registration_number", length = 50)
	private String registrationNumber;

	@Column(name = "address", length = 500)
	private String address;

	@Column(name = "phone", length = 40)
	private String phone;

	@Column(name = "email", length = 254)
	private String email;

	@Column(name = "pickup_location", length = 500)
	private String pickupLocation;

	/** A standing line, not a field typed on an order (FR-13.3). */
	@Column(name = "colour_disclaimer", length = 1000)
	private String colourDisclaimer;

	@Column(name = "bank_name", length = 100)
	private String bankName;

	@Column(name = "bank_account_name", length = 200)
	private String bankAccountName;

	@Column(name = "bank_account_number", length = 50)
	private String bankAccountNumber;

	@Column(name = "terms", length = 2000)
	private String terms;

	@Column(name = "deposit_percent", nullable = false)
	private int depositPercent;

	@Version
	@Column(name = "version", nullable = false)
	private Long version;

	protected Shop() {
		// for JPA
	}

	public Long id() {
		return id;
	}

	public String name() {
		return name;
	}

	public String registrationNumber() {
		return registrationNumber;
	}

	public String address() {
		return address;
	}

	public String phone() {
		return phone;
	}

	public String email() {
		return email;
	}

	public String pickupLocation() {
		return pickupLocation;
	}

	public String colourDisclaimer() {
		return colourDisclaimer;
	}

	public String bankName() {
		return bankName;
	}

	public String bankAccountName() {
		return bankAccountName;
	}

	public String bankAccountNumber() {
		return bankAccountNumber;
	}

	public String terms() {
		return terms;
	}

	public int depositPercent() {
		return depositPercent;
	}

	public Long version() {
		return version;
	}

	/** Settings, Shop details. */
	public void details(String name, String registrationNumber, String phone, String email, String address,
			String bankName, String bankAccountName, String bankAccountNumber, String terms) {
		this.name = name;
		this.registrationNumber = registrationNumber;
		this.phone = phone;
		this.email = email;
		this.address = address;
		this.bankName = bankName;
		this.bankAccountName = bankAccountName;
		this.bankAccountNumber = bankAccountNumber;
		this.terms = terms;
	}

	/** Settings, Pricing rules. */
	public void depositPercent(int depositPercent) {
		this.depositPercent = depositPercent;
	}

}
