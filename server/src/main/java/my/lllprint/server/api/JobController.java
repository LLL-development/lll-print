package my.lllprint.server.api;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import my.lllprint.server.job.JobService;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Print Jobs (BUILD_PLAN step 2). Admin only for now, like quotations;
 * the staff permission grid comes with step 7.
 */
@RestController
@RequestMapping("/api/v1/jobs")
public class JobController {

	private final JobService jobs;

	private final CurrentAccount current;

	public JobController(JobService jobs, CurrentAccount current) {
		this.jobs = jobs;
		this.current = current;
	}

	@GetMapping
	public List<JobReply> list() {
		return jobs.list(current.requireAdmin()).stream().map(JobReply::of).toList();
	}

	@GetMapping("/{id}")
	public JobReply one(@PathVariable Long id) {
		return JobReply.of(jobs.read(current.requireAdmin(), id));
	}

	@PutMapping("/{id}")
	public JobReply edit(@PathVariable Long id, @Valid @RequestBody Edit request) {
		return JobReply.of(jobs.edit(current.requireAdmin(), id, new JobService.Edited(request.jobTitle(),
				request.dueDate(), request.handoverPlan(), request.notes(),
				request.rows() == null ? List.of() : request.rows().stream()
						.map(row -> new JobService.Row(row.variant(), row.size(),
								row.quantity() == null ? 0 : row.quantity(), row.name(), row.number()))
						.toList(),
				request.version())));
	}

	@PostMapping("/{id}/stages/{stageId}/start")
	public JobReply start(@PathVariable Long id, @PathVariable Long stageId) {
		return JobReply.of(jobs.start(current.requireAdmin(), id, stageId));
	}

	@PostMapping("/{id}/stages/{stageId}/finish")
	public JobReply finish(@PathVariable Long id, @PathVariable Long stageId) {
		return JobReply.of(jobs.finish(current.requireAdmin(), id, stageId));
	}

	@PostMapping("/{id}/stages/{stageId}/reopen")
	public JobReply reopen(@PathVariable Long id, @PathVariable Long stageId) {
		return JobReply.of(jobs.reopen(current.requireAdmin(), id, stageId));
	}

	@PutMapping("/{id}/stages/{stageId}/target")
	public JobReply target(@PathVariable Long id, @PathVariable Long stageId, @RequestBody Target request) {
		return JobReply.of(jobs.target(current.requireAdmin(), id, stageId, request.targetDate()));
	}

	@PostMapping("/{id}/hand-over")
	public JobReply handOver(@PathVariable Long id, @Valid @RequestBody HandOver request) {
		return JobReply.of(jobs.handOver(current.requireAdmin(), id,
				new JobService.HandOver(request.how(), request.via(), request.trackingNumber())));
	}

	@PostMapping("/{id}/hand-over/reopen")
	public JobReply reopenHandOver(@PathVariable Long id) {
		return JobReply.of(jobs.reopenHandOver(current.requireAdmin(), id));
	}

	@PostMapping("/{id}/restart")
	public JobReply restart(@PathVariable Long id) {
		return JobReply.of(jobs.restart(current.requireAdmin(), id));
	}

	@PostMapping("/{id}/cancel")
	public JobReply cancel(@PathVariable Long id) {
		return JobReply.of(jobs.cancel(current.requireAdmin(), id));
	}

	public record Edit(
			@NotBlank(message = "Type the job title.") @Size(max = 200) String jobTitle,
			@NotNull(message = "Choose the due date.") LocalDate dueDate,
			String handoverPlan,
			@Size(max = 2000) String notes,
			@Valid List<EditRow> rows,
			@NotNull Long version) {
	}

	public record EditRow(
			@Size(max = 200) String variant,
			@Size(max = 40) String size,
			Integer quantity,
			@Size(max = 100) String name,
			@Size(max = 20) String number) {
	}

	/** An empty date clears the target. */
	public record Target(LocalDate targetDate) {
	}

	public record HandOver(
			@NotBlank(message = "Choose sent out or collected.") String how,
			@Size(max = 40) String via,
			@Size(max = 80) String trackingNumber) {
	}

}
