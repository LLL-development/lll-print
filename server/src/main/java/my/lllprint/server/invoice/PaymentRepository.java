package my.lllprint.server.invoice;

import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

	List<Payment> findByInvoiceIdOrderByPaidOnAscIdAsc(Long invoiceId);

	List<Payment> findByInvoiceIdIn(Collection<Long> invoiceIds);

	/** The same payment already recorded a moment ago: a double click, or a save sent twice. */
	boolean existsByInvoiceIdAndAmountSenAndMethodAndPaidOnAndRecordedAtAfter(Long invoiceId, long amountSen,
			PaymentMethod method, LocalDate paidOn, Instant after);

}
