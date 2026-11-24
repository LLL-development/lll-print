package my.lllprint.server.invoice;

import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

	List<Payment> findByInvoiceIdOrderByPaidOnAscIdAsc(Long invoiceId);

	List<Payment> findByInvoiceIdIn(Collection<Long> invoiceIds);

}
