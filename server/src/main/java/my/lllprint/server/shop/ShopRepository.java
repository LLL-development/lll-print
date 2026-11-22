package my.lllprint.server.shop;

import org.springframework.data.jpa.repository.JpaRepository;

/** The shop's own details, read by whatever shows them to a customer (FR-13.4). */
public interface ShopRepository extends JpaRepository<Shop, Long> {

}
