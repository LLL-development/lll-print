package my.lllprint.server.api;

import java.time.LocalDate;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.io.IOException;

import my.lllprint.server.job.JobFileService;
import my.lllprint.server.job.JobService;

import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.multipart.MultipartFile;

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

	private final JobFileService files;

	private final CurrentAccount current;

	public JobController(JobService jobs, JobFileService files, CurrentAccount current) {
		this.jobs = jobs;
		this.files = files;
		this.current = current;
	}

	/** Assign staff: who a stage can be given to, with their open jobs (canvas-F AssignStaff.html). */
	@GetMapping("/staff-choices")
	public List<JobService.StaffChoice> staffChoices() {
		return jobs.staffChoices(current.requirePage("print_jobs:edit"));
	}

	/** One stage, or with no stage every stage not yet finished ("Whole job"). No one takes it away. */
	@PutMapping("/{id}/assign")
	public JobReply assign(@PathVariable Long id, @RequestBody Assign request) {
		return reply(jobs.assign(current.requirePage("print_jobs:edit"), id, request.stageId(), request.staffAccountId()));
	}

	public record Assign(Long stageId, Long staffAccountId) {
	}

	/** Artwork: the mockup and the print file (canvas-F Artwork.html). */
	@GetMapping("/{id}/files")
	public List<JobFileService.Listed> files(@PathVariable Long id) {
		return files.list(current.requirePage("print_jobs:view"), id);
	}

	@PostMapping(path = "/{id}/files", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@ResponseStatus(HttpStatus.CREATED)
	public JobFileService.Listed addFile(@PathVariable Long id, @RequestParam String kind,
			@RequestParam MultipartFile file) throws IOException {
		return files.add(current.requirePage("print_jobs:edit"), id, kind, file.getOriginalFilename(), file.getContentType(),
				file.getBytes());
	}

	@GetMapping("/{id}/files/{fileId}")
	public ResponseEntity<byte[]> file(@PathVariable Long id, @PathVariable Long fileId) {
		JobFileService.Content found = files.read(current.requirePage("print_jobs:view"), id, fileId);
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(found.contentType()))
				.header(HttpHeaders.CONTENT_DISPOSITION,
						ContentDisposition.inline().filename(found.fileName()).build().toString())
				.body(found.bytes());
	}

	@DeleteMapping("/{id}/files/{fileId}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	public void removeFile(@PathVariable Long id, @PathVariable Long fileId) {
		files.remove(current.requirePage("print_jobs:edit"), id, fileId);
	}

	@GetMapping
	public List<JobReply> list() {
		return jobs.list(current.get()).stream().map(this::reply).toList();
	}

	@GetMapping("/{id}")
	public JobReply one(@PathVariable Long id) {
		return reply(jobs.read(current.get(), id));
	}

	@PutMapping("/{id}")
	public JobReply edit(@PathVariable Long id, @Valid @RequestBody Edit request) {
		return reply(jobs.edit(current.requirePage("print_jobs:edit"), id, new JobService.Edited(request.jobTitle(),
				request.dueDate(), request.handoverPlan(), request.deliveryAddress(), request.notes(),
				request.rows() == null ? List.of() : request.rows().stream()
						.map(row -> new JobService.Row(row.variant(), row.size(),
								row.quantity() == null ? 0 : row.quantity(), row.name(), row.number()))
						.toList(),
				request.version())));
	}

	@PostMapping("/{id}/stages/{stageId}/start")
	public JobReply start(@PathVariable Long id, @PathVariable Long stageId) {
		return reply(jobs.start(current.requirePage("print_jobs:edit"), id, stageId));
	}

	@PostMapping("/{id}/stages/{stageId}/finish")
	public JobReply finish(@PathVariable Long id, @PathVariable Long stageId) {
		return reply(jobs.finish(current.requirePage("print_jobs:edit"), id, stageId));
	}

	@PostMapping("/{id}/stages/{stageId}/reopen")
	public JobReply reopen(@PathVariable Long id, @PathVariable Long stageId) {
		return reply(jobs.reopen(current.requirePage("print_jobs:edit"), id, stageId));
	}

	@PutMapping("/{id}/stages/{stageId}/target")
	public JobReply target(@PathVariable Long id, @PathVariable Long stageId, @RequestBody Target request) {
		return reply(jobs.target(current.requirePage("print_jobs:edit"), id, stageId, request.targetDate()));
	}

	@PostMapping("/{id}/hand-over")
	public JobReply handOver(@PathVariable Long id, @Valid @RequestBody HandOver request) {
		return reply(jobs.handOver(current.requirePage("print_jobs:edit"), id,
				new JobService.HandOver(request.how(), request.via(), request.trackingNumber(),
						request.deliveryAddress())));
	}

	@PostMapping("/{id}/hand-over/reopen")
	public JobReply reopenHandOver(@PathVariable Long id) {
		return reply(jobs.reopenHandOver(current.requirePage("print_jobs:edit"), id));
	}

	@PostMapping("/{id}/restart")
	public JobReply restart(@PathVariable Long id) {
		return reply(jobs.restart(current.requirePage("print_jobs:edit"), id));
	}

	@PostMapping("/{id}/cancel")
	public JobReply cancel(@PathVariable Long id) {
		return reply(jobs.cancel(current.requirePage("print_jobs:delete"), id));
	}

	/** The balance on the job's invoice shows only to people who see prices. */
	private JobReply reply(JobService.JobView view) {
		return JobReply.of(view, current.get().seesPrices());
	}

	public record Edit(
			@NotBlank(message = "Type the job title.") @Size(max = 200) String jobTitle,
			@NotNull(message = "Choose the due date.") LocalDate dueDate,
			String handoverPlan,
			@Size(max = 500) String deliveryAddress,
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
			@Size(max = 80) String trackingNumber,
			@Size(max = 500) String deliveryAddress) {
	}

}
