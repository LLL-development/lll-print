package my.lllprint.server.job;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface JobRepository extends JpaRepository<Job, Long> {

	Optional<Job> findByQuotationId(Long quotationId);

	List<Job> findByShopIdAndIdIn(Long shopId, List<Long> ids);

	List<Job> findByShopIdOrderByIdDesc(Long shopId);

	Optional<Job> findByIdAndShopId(Long id, Long shopId);

	Optional<Job> findByPublicToken(String publicToken);

}
