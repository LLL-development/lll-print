package my.lllprint.server.job;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface JobEventRepository extends JpaRepository<JobEvent, Long> {

	/** Oldest first: the order things happened in. */
	List<JobEvent> findByJobIdOrderByHappenedAtAscIdAsc(Long jobId);

}
