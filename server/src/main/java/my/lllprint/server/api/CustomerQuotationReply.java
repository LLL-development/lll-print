package my.lllprint.server.api;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

import my.lllprint.server.order.OrderService;
import my.lllprint.server.order.QuotationGarmentGroup;
import my.lllprint.server.order.QuotationSize;
import my.lllprint.server.shop.Shop;

/**
 * What the customer sees when they open the link (FR-2.4).
 *
 * <p>This is a different reply from the one the shop's own screens get, and
 * that is the point: it is built field by field from what a customer may see,
 * so nothing internal can reach it by being added to the order's own reply
 * later.
 *
 * <p>Not here, deliberately: where the order came from, any note written for
 * Admin, the customer's own record, the job behind it, any invoice, any
 * payment, and the version used for saving. An internal note never appears on
 * anything a customer sees (FR-2.4, FR-9.5).
 *
 * <p>All money is whole sen. The screen turns it into RM for a person
 * (FR-1.8, NFR-2.4).
 */
public record CustomerQuotationReply(
		TheShop shop,
		String number,
		String jobTitle,
		String customerName,
		/** The customer's own phone, under Bill to, as on the invoice. */
		String customerPhone,
		/** The day it was sent: the issue date. */
		LocalDate issuedOn,
		/** The courier's delivery address under Bill to; null for self collect. */
		String deliveryAddress,
		LocalDate dateWanted,
		LocalDate validUntil,
		/** FR-2.3. Its prices are no longer offered, and it says so plainly. */
		boolean validityDatePassed,
		long pieces,
		long basePricePerPieceSen,
		long itemSubtotalSen,
		long shippingChargeSen,
		long grandTotalSen,
		/** Every priced line with its arithmetic, which is what FR-1.7 asks to be shown. */
		List<Line> workings,
		List<Specification> specifications,
		List<GarmentGroup> garmentGroups,
		List<Charge> charges) {

	/** The shop's own details, as they appear on anything a customer sees (FR-13.4). */
	public record TheShop(String name, String registrationNumber, String address, String phone, String email,
			String colourDisclaimer, String bankName, String bankAccountName, String bankAccountNumber,
			String terms) {
	}

	public record Line(String part, String what, long howMany, long eachSen, long amountSen) {
	}

	public record Specification(String kind, String name, long priceSen, String chargedPer) {
	}

	public record Chosen(String name, Long priceSen, String chargedPer) {
	}

	public record GarmentGroup(Chosen neck, Chosen sleeve, String note, List<Size> sizes) {
	}

	public record Size(String name, long priceSen, int quantity, String note) {
	}

	public record Charge(String name, long amountSen, String chargedPer) {
	}

	public static CustomerQuotationReply of(OrderService.CustomerCopy copy) {
		Shop shop = copy.shop();
		OrderService.SavedOrder saved = copy.order();
		var quotation = saved.quotation();

		List<Line> workings = saved.workings().lines().stream()
				.map(line -> new Line(line.kind().name().toLowerCase(), line.what(), line.howMany(),
						line.eachSen(), line.amountSen()))
				.toList();

		List<Specification> specifications = saved.specifications().stream()
				.map(specification -> new Specification(specification.kind().name().toLowerCase(),
						specification.name(), specification.priceSen(), specification.chargedPer().code()))
				.toList();

		List<GarmentGroup> groups = saved.garmentGroups().stream()
				.map(group -> new GarmentGroup(chosen(group.neck()), chosen(group.sleeve()), group.note(),
						sizesOf(saved, group)))
				.toList();

		List<Charge> charges = saved.charges().stream()
				.map(charge -> new Charge(charge.name(), charge.amountSen(), charge.chargedPer().code()))
				.toList();

		return new CustomerQuotationReply(
				new TheShop(shop.name(), shop.registrationNumber(), shop.address(), shop.phone(), shop.email(),
						shop.colourDisclaimer(), shop.bankName(), shop.bankAccountName(), shop.bankAccountNumber(),
						shop.terms()),
				quotation.number(),
				quotation.jobTitle(),
				quotation.customerName(),
				quotation.customerPhone(),
				quotation.sentAt() == null ? null
						: LocalDate.ofInstant(quotation.sentAt(), ZoneId.of("Asia/Kuala_Lumpur")),
				quotation.needsADeliveryAddress() ? quotation.deliveryAddress() : null,
				quotation.dateWanted(),
				quotation.validUntil(),
				copy.hasPassedItsValidityDate(),
				saved.workings().pieces(),
				quotation.pricePerPieceSen(),
				quotation.itemSubtotalSen(),
				quotation.shippingChargeSen(),
				quotation.grandTotalSen(),
				workings,
				specifications,
				groups,
				charges);
	}

	private static List<Size> sizesOf(OrderService.SavedOrder saved, QuotationGarmentGroup group) {
		List<QuotationSize> found = saved.sizesByGroup().getOrDefault(group.id(), List.of());
		return found.stream()
				.map(size -> new Size(size.name(), size.priceSen(), size.quantity(), size.note()))
				.toList();
	}

	private static Chosen chosen(my.lllprint.server.order.OrderToPrice.Chosen option) {
		return option == null ? null
				: new Chosen(option.name(), option.priceSen(),
						option.chargedPer() == null ? null : option.chargedPer().code());
	}

}
