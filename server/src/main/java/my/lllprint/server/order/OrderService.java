package my.lllprint.server.order;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import my.lllprint.server.api.Refusal;
import my.lllprint.server.api.Refused;
import my.lllprint.server.catalogue.CatalogueOption;
import my.lllprint.server.catalogue.CatalogueOptionRepository;
import my.lllprint.server.catalogue.ChargedPer;
import my.lllprint.server.catalogue.CustomerPrice;
import my.lllprint.server.catalogue.CustomerPriceRepository;
import my.lllprint.server.contacts.Contact;
import my.lllprint.server.contacts.ContactRepository;
import my.lllprint.server.identity.AskingAccount;
import my.lllprint.server.shop.Shop;
import my.lllprint.server.shop.ShopRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Starting an order, saving it, and reading it back with its working out
 * (FR-1, FR-2).
 *
 * <p>One place owns each write. The form's save is this one method, and it owns
 * its transaction: the order, its three levels and its totals are written
 * together or not at all.
 *
 * <p>Nothing the browser sends about a price is believed. Every price is
 * resolved here from the catalogue, the customer's own prices, or a one-off
 * price typed for this order, in that order (FR-1.5, SEC-7).
 */
@Service
public class OrderService {

	private static final String QUOTATION = "quotation";

	/** The shop's own day, which is what a validity date is measured against (NFR-2.3). */
	private static final ZoneId THE_SHOPS_DAY = ZoneId.of("Asia/Kuala_Lumpur");

	/**
	 * 32 random bytes behind the customer's link. Long enough that guessing one
	 * is not a thing anybody does, and unrelated to Q-0001 (SEC-5).
	 */
	private static final int LINK_BYTES = 32;

	private static final SecureRandom RANDOM = new SecureRandom();

	private final QuotationRepository quotations;

	private final QuotationSpecificationRepository specifications;

	private final QuotationGarmentGroupRepository garmentGroups;

	private final QuotationSizeRepository sizes;

	private final QuotationChargeRepository charges;

	private final DocumentNumberRepository numbers;

	private final CatalogueOptionRepository options;

	private final CustomerPriceRepository customerPrices;

	private final ContactRepository contacts;

	private final ShopRepository shops;

	private final Clock clock;

	public OrderService(QuotationRepository quotations, QuotationSpecificationRepository specifications,
			QuotationGarmentGroupRepository garmentGroups, QuotationSizeRepository sizes,
			QuotationChargeRepository charges, DocumentNumberRepository numbers,
			CatalogueOptionRepository options, CustomerPriceRepository customerPrices,
			ContactRepository contacts, ShopRepository shops, Clock clock) {
		this.quotations = quotations;
		this.specifications = specifications;
		this.garmentGroups = garmentGroups;
		this.sizes = sizes;
		this.charges = charges;
		this.numbers = numbers;
		this.options = options;
		this.customerPrices = customerPrices;
		this.contacts = contacts;
		this.shops = shops;
		this.clock = clock;
	}

	/**
	 * Starts a draft. The job title may still be blank; a draft needs no title
	 * until it is sent (BUILD_PLAN finish run fixes).
	 */
	@Transactional
	public Quotation startDraft(AskingAccount account, String jobTitle) {
		return quotations.saveAndFlush(
				new Quotation(account.shopId(), nextNumber(account), jobTitle == null ? "" : jobTitle.strip()));
	}

	/**
	 * Saves what has been typed so far, and works the total out again from the
	 * lines (SEC-7).
	 *
	 * <p>Accepted only while the order is a draft. Once sent, the priced columns
	 * are frozen and a change is a new quotation rather than an edit (FR-2.7,
	 * SEC-9a).
	 */
	@Transactional
	public SavedOrder save(AskingAccount account, Long id, TypedOrder typed) {
		Quotation quotation = mine(account, id);

		if (!quotation.isDraft()) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW,
					"This order has already been sent, so it cannot be changed. Make a new quotation instead.");
		}
		if (quotation.version() == null || quotation.version() != typed.version()) {
			throw new Refused(Refusal.CHANGED_BY_SOMEONE_ELSE,
					"Someone else changed this order since it was read. Look at it again before saving.");
		}

		Contact customer = customerOrNothing(account, typed.contactId());
		Map<Long, Long> theirOwnPrices = pricesFor(account, customer);

		// Build what the calculator needs, resolving every price here.
		List<OrderToPrice.Specification> specificationsToPrice = new ArrayList<>();
		for (TypedOrder.TypedSpecification typedSpecification : typed.specifications()) {
			OrderToPrice.SpecificationKind kind = specificationKind(typedSpecification.kind());
			OrderToPrice.Chosen chosen = resolve(account, typedSpecification.catalogueOptionId(),
					typedSpecification.onePriceSen(), theirOwnPrices);
			specificationsToPrice.add(new OrderToPrice.Specification(kind, chosen));
		}

		List<OrderToPrice.GarmentGroup> groupsToPrice = new ArrayList<>();
		for (TypedOrder.TypedGarmentGroup typedGroup : typed.garmentGroups()) {
			List<OrderToPrice.SizeEntry> sizeEntries = new ArrayList<>();
			for (TypedOrder.TypedSize typedSize : typedGroup.sizes()) {
				OrderToPrice.Chosen size = resolve(account, typedSize.catalogueOptionId(), typedSize.onePriceSen(),
						theirOwnPrices);
				if (size == null) {
					throw new Refused(Refusal.INVALID, "Every size entry needs a size chosen.",
							Map.of("catalogueOptionId", "Choose a size."));
				}
				sizeEntries.add(new OrderToPrice.SizeEntry(size, typedSize.quantity(), tidy(typedSize.note())));
			}
			groupsToPrice.add(new OrderToPrice.GarmentGroup(
					resolve(account, typedGroup.neckOptionId(), typedGroup.neckOnePriceSen(), theirOwnPrices),
					resolve(account, typedGroup.sleeveOptionId(), typedGroup.sleeveOnePriceSen(), theirOwnPrices),
					tidy(typedGroup.note()), sizeEntries));
		}

		List<OrderToPrice.OrderCharge> chargesToPrice = new ArrayList<>();
		for (TypedOrder.TypedCharge typedCharge : typed.charges()) {
			chargesToPrice.add(new OrderToPrice.OrderCharge(tidy(typedCharge.name()), typedCharge.amountSen(),
					chargedPer(typedCharge.chargedPer())));
		}

		OrderToPrice toPrice = new OrderToPrice(typed.onePriceOverrideSen(), specificationsToPrice, groupsToPrice,
				chargesToPrice, typed.shippingChargeSen());
		PriceWorkings workings = OrderPricing.workOut(toPrice);

		quotation.typedOnTheForm(typed.jobTitle().strip(), customer == null ? null : customer.id(),
				customer == null ? null : customer.name(),
				customer == null ? null : customer.phone(),
				customer == null ? null : customer.email(),
				customer == null ? null : customer.address(),
				typed.dateWanted(), tidy(typed.sourceNote()), typed.shippingChargeSen());
		String handOver = handOverOf(typed.handOver());
		quotation.handOverIs(handOver, "collect".equals(handOver) ? null : tidy(typed.deliveryAddress()));
		quotation.totals(workings.lines().get(0).eachSen(), workings.itemSubtotalSen(), workings.grandTotalSen());

		writeTheLevels(account, quotation, specificationsToPrice, groupsToPrice, chargesToPrice, typed);

		return read(account, quotation.id());
	}

	/**
	 * Sends it to the customer: the validity date is set, the customer's link is
	 * made, and from here what the customer was shown is frozen (FR-2.3, FR-2.4,
	 * SEC-9a).
	 *
	 * <p>Nothing is sent anywhere by the server. It makes the link; Admin copies
	 * it and sends it themselves (FR-2.4).
	 *
	 * <p>Only a draft can be sent. A second send is refused rather than quietly
	 * making a second link, because the customer may already be holding the
	 * first one.
	 */
	@Transactional
	public SavedOrder send(AskingAccount account, Long id, LocalDate validUntil) {
		Quotation quotation = mine(account, id);

		if (!quotation.isDraft()) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW, "This order has already been sent.");
		}
		if (quotation.jobTitle() == null || quotation.jobTitle().isBlank()) {
			throw new Refused(Refusal.INVALID, "Type the job title before sending.",
					Map.of("jobTitle", "Type what this order is called."));
		}
		if (quotation.needsADeliveryAddress() && quotation.deliveryAddress() == null) {
			throw new Refused(Refusal.INVALID, "Type the delivery address before sending.",
					Map.of("deliveryAddress", "A courier order needs a delivery address."));
		}
		if (validUntil == null) {
			throw new Refused(Refusal.INVALID, "Say how long these prices are good for.",
					Map.of("validUntil", "Choose the last day this quotation is good for."));
		}
		if (validUntil.isBefore(today())) {
			throw new Refused(Refusal.INVALID, "That date has already passed.",
					Map.of("validUntil", "Choose today or a day after it."));
		}

		SavedOrder beforeSending = load(quotation);
		if (beforeSending.workings().pieces() <= 0) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW,
					"There is nothing on this order yet, so there is nothing to send.");
		}

		quotation.sent(validUntil, aLinkNobodyCanGuess(), clock.instant());
		quotations.flush();

		return load(quotation);
	}

	/**
	 * Deletes a draft and everything typed on it. A draft was never shown to the
	 * customer, so nothing points at it; a sent quotation is never deleted. Its
	 * Q number is not handed out again.
	 */
	@Transactional
	public void deleteDraft(AskingAccount account, Long id) {
		Quotation quotation = mine(account, id);
		if (!quotation.isDraft()) {
			throw new Refused(Refusal.NOT_POSSIBLE_NOW,
					"Only a draft can be deleted. This quotation has already been sent.");
		}
		for (QuotationGarmentGroup group : garmentGroups.findByQuotationIdOrderBySortOrderAscIdAsc(quotation.id())) {
			sizes.deleteByGarmentGroupId(group.id());
		}
		sizes.flush();
		garmentGroups.deleteByQuotationId(quotation.id());
		specifications.deleteByQuotationId(quotation.id());
		charges.deleteByQuotationId(quotation.id());
		garmentGroups.flush();
		quotations.delete(quotation);
		quotations.flush();
	}

	/** One order, all three levels, and the total worked out again from them (SEC-7). */
	@Transactional(readOnly = true)
	public SavedOrder read(AskingAccount account, Long id) {
		return load(mine(account, id));
	}

	/**
	 * The customer's copy, found by the link and nothing else (FR-2.4, SEC-5).
	 *
	 * <p>This is the only read in the server that is not scoped by a signed-in
	 * account, so the token does all the work: it reaches exactly one quotation,
	 * and the shop comes off the row that is found. There is no way to list, to
	 * search, or to reach anything else from here.
	 *
	 * <p>A quotation past its validity date still answers and says so. Passing
	 * the date deletes and changes nothing (FR-2.3).
	 */
	@Transactional(readOnly = true)
	public CustomerCopy readByPublicToken(String token) {
		String link = tidy(token);
		if (link == null) {
			throw new Refused(Refusal.NOT_FOUND, "This link does not open a quotation.");
		}
		Quotation quotation = quotations.findByPublicToken(link)
				// A dead link, a withdrawn one and one that never existed are all
				// answered identically, so nothing is revealed (SEC-5).
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "This link does not open a quotation."));

		Shop shop = shops.findById(quotation.shopId())
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "This link does not open a quotation."));

		return new CustomerCopy(shop, load(quotation), quotation.hasPassedItsValidityDate(today()));
	}

	/** One order with its levels and its working out, however it was found. */
	private SavedOrder load(Quotation quotation) {
		List<QuotationSpecification> savedSpecifications =
				specifications.findByQuotationIdOrderBySortOrderAscIdAsc(quotation.id());
		List<QuotationGarmentGroup> savedGroups =
				garmentGroups.findByQuotationIdOrderBySortOrderAscIdAsc(quotation.id());
		List<QuotationCharge> savedCharges = charges.findByQuotationIdOrderBySortOrderAscIdAsc(quotation.id());

		Map<Long, List<QuotationSize>> sizesByGroup = new HashMap<>();
		for (QuotationGarmentGroup group : savedGroups) {
			sizesByGroup.put(group.id(), sizes.findByGarmentGroupIdOrderBySortOrderAscIdAsc(group.id()));
		}

		List<OrderToPrice.Specification> toPriceSpecifications = savedSpecifications.stream()
				.map(saved -> new OrderToPrice.Specification(saved.kind(), new OrderToPrice.Chosen(
						saved.catalogueOptionId(), saved.name(), saved.priceSen(), saved.chargedPer())))
				.toList();

		List<OrderToPrice.GarmentGroup> toPriceGroups = savedGroups.stream()
				.map(group -> new OrderToPrice.GarmentGroup(group.neck(), group.sleeve(), group.note(),
						sizesByGroup.getOrDefault(group.id(), List.of()).stream()
								.map(size -> new OrderToPrice.SizeEntry(size.chosen(), size.quantity(), size.note()))
								.toList()))
				.toList();

		List<OrderToPrice.OrderCharge> toPriceCharges = savedCharges.stream()
				.map(charge -> new OrderToPrice.OrderCharge(charge.name(), charge.amountSen(), charge.chargedPer()))
				.toList();

		PriceWorkings workings = OrderPricing.workOut(new OrderToPrice(
				// The base price per piece shown at save time (typed override or
				// catalogue price) is frozen on the quotation itself; reusing it here
				// is what keeps every re-read matching what was saved (FR-2.2), instead
				// of recomputing from the material's own saved price, which ignores a
				// typed override.
				quotation.pricePerPieceSen(), toPriceSpecifications, toPriceGroups, toPriceCharges,
				quotation.shippingChargeSen()));

		return new SavedOrder(quotation, savedSpecifications, savedGroups, sizesByGroup, savedCharges, workings);
	}

	@Transactional(readOnly = true)
	public List<Quotation> list(AskingAccount account) {
		return quotations.findByShopIdOrderByIdDesc(account.shopId());
	}

	/**
	 * Writes the three levels again from scratch.
	 *
	 * <p>A draft being typed changes shape constantly - a garment group removed,
	 * a size added - so the saved levels are replaced rather than matched up row
	 * by row. The whole save is one transaction, so nothing is ever half
	 * replaced.
	 */
	private void writeTheLevels(AskingAccount account, Quotation quotation,
			List<OrderToPrice.Specification> specificationsToPrice, List<OrderToPrice.GarmentGroup> groupsToPrice,
			List<OrderToPrice.OrderCharge> chargesToPrice, TypedOrder typed) {
		for (QuotationGarmentGroup existing : garmentGroups.findByQuotationIdOrderBySortOrderAscIdAsc(
				quotation.id())) {
			sizes.deleteByGarmentGroupId(existing.id());
		}
		sizes.flush();
		garmentGroups.deleteByQuotationId(quotation.id());
		specifications.deleteByQuotationId(quotation.id());
		charges.deleteByQuotationId(quotation.id());
		garmentGroups.flush();

		int order = 0;
		for (OrderToPrice.Specification specification : specificationsToPrice) {
			OrderToPrice.Chosen chosen = specification.chosen();
			if (chosen == null) {
				continue;
			}
			specifications.save(new QuotationSpecification(account.shopId(), quotation.id(), specification.kind(),
					chosen.catalogueOptionId(), chosen.name(), chosen.priceSen(), chosen.chargedPer(), order++));
		}

		order = 0;
		for (int groupIndex = 0; groupIndex < groupsToPrice.size(); groupIndex++) {
			OrderToPrice.GarmentGroup group = groupsToPrice.get(groupIndex);
			QuotationGarmentGroup saved =
					new QuotationGarmentGroup(account.shopId(), quotation.id(), group.note(), order++);
			saved.neck(group.neck());
			saved.sleeve(group.sleeve());
			garmentGroups.save(saved);
			garmentGroups.flush();

			int sizeOrder = 0;
			List<TypedOrder.TypedSize> typedSizes = typed.garmentGroups().get(groupIndex).sizes();
			for (int sizeIndex = 0; sizeIndex < group.sizes().size(); sizeIndex++) {
				OrderToPrice.SizeEntry entry = group.sizes().get(sizeIndex);
				sizes.save(new QuotationSize(account.shopId(), saved.id(), entry.size(), (int) entry.quantity(),
						tidy(typedSizes.get(sizeIndex).note()), sizeOrder++));
			}
		}

		order = 0;
		for (OrderToPrice.OrderCharge charge : chargesToPrice) {
			charges.save(new QuotationCharge(account.shopId(), quotation.id(), charge.name(), charge.amountSen(),
					charge.chargedPer(), order++));
		}
		charges.flush();
	}

	/**
	 * FR-1.5, in order: a one-off price typed for this order, then a price set
	 * for this customer, then the standard price from the catalogue.
	 *
	 * <p>The name and the way it is charged always come from the catalogue. What
	 * the browser sent about either is ignored (SEC-2).
	 */
	private OrderToPrice.Chosen resolve(AskingAccount account, Long optionId, Long onePriceSen,
			Map<Long, Long> theirOwnPrices) {
		if (optionId == null) {
			return null;
		}
		CatalogueOption option = options.findByIdAndShopId(optionId, account.shopId())
				.orElseThrow(() -> new Refused(Refusal.INVALID, "That option is not in this shop's catalogue.",
						Map.of("catalogueOptionId", "Choose one from the list.")));

		long priceSen;
		if (onePriceSen != null) {
			priceSen = onePriceSen;
		}
		else if (theirOwnPrices.containsKey(option.id())) {
			priceSen = theirOwnPrices.get(option.id());
		}
		else {
			priceSen = option.standardPriceSen();
		}
		return new OrderToPrice.Chosen(option.id(), option.name(), priceSen, option.chargedPer());
	}

	private Map<Long, Long> pricesFor(AskingAccount account, Contact customer) {
		if (customer == null) {
			return Map.of();
		}
		Map<Long, Long> prices = new HashMap<>();
		for (CustomerPrice price : customerPrices.findByShopIdAndContactId(account.shopId(), customer.id())) {
			prices.put(price.catalogueOptionId(), price.priceSen());
		}
		return prices;
	}

	private Contact customerOrNothing(AskingAccount account, Long contactId) {
		if (contactId == null) {
			return null;
		}
		return contacts.findByIdAndShopId(contactId, account.shopId())
				.orElseThrow(() -> new Refused(Refusal.INVALID, "That customer is not in this shop.",
						Map.of("contactId", "Choose a customer.")));
	}

	private Quotation mine(AskingAccount account, Long id) {
		return quotations.findByIdAndShopId(id, account.shopId())
				// Another shop's order is answered exactly like one that does not
				// exist, so nothing is revealed (SEC-2).
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "That order is not in this shop."));
	}

	/** Q-0001, taken inside this transaction so two orders cannot take the same one (D-X). */
	private String nextNumber(AskingAccount account) {
		DocumentNumber counter = numbers.findByShopIdAndKind(account.shopId(), QUOTATION)
				.orElseGet(() -> numbers.saveAndFlush(new DocumentNumber(account.shopId(), QUOTATION)));
		long next = counter.takeTheNext();
		numbers.saveAndFlush(counter);
		return "Q-%04d".formatted(next);
	}

	private static OrderToPrice.SpecificationKind specificationKind(String kind) {
		try {
			return OrderToPrice.SpecificationKind.valueOf(kind.strip().toUpperCase());
		}
		catch (IllegalArgumentException | NullPointerException notOneOfThem) {
			throw new Refused(Refusal.INVALID, "That is not one of the order specifications.",
					Map.of("kind", "Use material, printing_method or print_location."));
		}
	}

	/**
	 * Collect at shop or Delivery. The courier is chosen at Sent out, so a
	 * courier sent here (an older form) is kept as Delivery. Empty is collect.
	 */
	private static String handOverOf(String typed) {
		String plan = tidy(typed);
		if (plan == null) {
			return "collect";
		}
		if (my.lllprint.server.job.JobService.COURIERS.contains(plan)) {
			return "delivery";
		}
		if (!"collect".equals(plan) && !"delivery".equals(plan)) {
			throw new Refused(Refusal.INVALID, "Choose how the order is handed over.",
					Map.of("handOver", "Use collect or delivery."));
		}
		return plan;
	}

	private static ChargedPer chargedPer(String chargedPer) {
		return ChargedPer.find(chargedPer == null ? "" : chargedPer.strip())
				.orElseThrow(() -> new Refused(Refusal.INVALID, "Say how this charge is made.",
						Map.of("chargedPer", "Use piece or order.")));
	}

	/** The shop's own day, not the server's (NFR-2.3). */
	private LocalDate today() {
		return LocalDate.ofInstant(clock.instant(), THE_SHOPS_DAY);
	}

	/**
	 * The customer's link (FR-2.4, SEC-5).
	 *
	 * <p>Random, not worked out from the quotation, so one link says nothing
	 * about the next. Written in the URL-safe alphabet because it is going into
	 * a web address that a person will paste into WhatsApp.
	 */
	private static String aLinkNobodyCanGuess() {
		byte[] bytes = new byte[LINK_BYTES];
		RANDOM.nextBytes(bytes);
		return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
	}

	private static String tidy(String value) {
		if (value == null) {
			return null;
		}
		String tidied = value.strip();
		return tidied.isEmpty() ? null : tidied;
	}

	/** An order as it was saved, with its levels and the working out. */
	public record SavedOrder(
			Quotation quotation,
			List<QuotationSpecification> specifications,
			List<QuotationGarmentGroup> garmentGroups,
			Map<Long, List<QuotationSize>> sizesByGroup,
			List<QuotationCharge> charges,
			PriceWorkings workings) {
	}

	/**
	 * What the customer's link opens: the shop's own details, the order as it was
	 * quoted, and whether the prices are still being offered (FR-2.3, FR-2.4).
	 */
	public record CustomerCopy(Shop shop, SavedOrder order, boolean hasPassedItsValidityDate) {
	}

}
