package my.lllprint.server.job;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface JobRowRepository extends JpaRepository<JobRow, Long> {

	List<JobRow> findByJobIdOrderByPositionAsc(Long jobId);

	void deleteByJobId(Long jobId);

}
