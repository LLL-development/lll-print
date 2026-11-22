package my.lllprint.server.order;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

/** Every query names the shop, because the shop comes from the signed-in account (SEC-2). */
public interface QuotationRepository extends JpaRepository<Quotation, Long> {

	Optional<Quotation> findByIdAndShopId(Long id, Long shopId);

	List<Quotation> findByShopIdOrderByIdDesc(Long shopId);

	/**
	 * The one lookup in the whole server that does not name the shop, because
	 * the customer's link is not signed in and names no shop (SEC-5).
	 *
	 * <p>The token is the authority on its own: it is long and random, it bears
	 * no relation to {@code Q-0001}, and it reaches exactly one quotation. The
	 * shop comes off the row that is found.
	 */
	Optional<Quotation> findByPublicToken(String publicToken);

}
