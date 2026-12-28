package my.lllprint.server.job;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface JobStageRepository extends JpaRepository<JobStage, Long> {

	List<JobStage> findByJobIdOrderByPositionAsc(Long jobId);

	List<JobStage> findByAssignedTo(Long staffAccountId);

}
