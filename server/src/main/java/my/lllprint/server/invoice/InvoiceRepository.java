package my.lllprint.server.invoice;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.LockModeType;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {

	List<Invoice> findByShopIdOrderByIdDesc(Long shopId);

	Optional<Invoice> findByJobId(Long jobId);

	Optional<Invoice> findByIdAndShopId(Long id, Long shopId);

	Optional<Invoice> findByPublicToken(String publicToken);

	/**
	 * Locked while a payment is recorded, so two saves of the same invoice queue
	 * and the second sees the first one's payment and the balance after it.
	 */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Invoice> findLockedByIdAndShopId(Long id, Long shopId);

}
