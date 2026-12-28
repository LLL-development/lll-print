package my.lllprint.server.identity;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface StaffPermissionRepository extends JpaRepository<StaffPermission, Long> {

	List<StaffPermission> findByStaffAccountId(Long staffAccountId);

	List<StaffPermission> findByShopId(Long shopId);

	void deleteByStaffAccountId(Long staffAccountId);

}
