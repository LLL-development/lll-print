package my.lllprint.server.invoice;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface InvoiceRepository extends JpaRepository<Invoice, Long> {

	List<Invoice> findByShopIdOrderByIdDesc(Long shopId);

	Optional<Invoice> findByJobId(Long jobId);

	Optional<Invoice> findByIdAndShopId(Long id, Long shopId);

	Optional<Invoice> findByPublicToken(String publicToken);

}
