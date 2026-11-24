package my.lllprint.server.api;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import my.lllprint.server.job.JobService;

/**
 * One job as Print Jobs, the job popup and Edit job show it. No money is in
 * here: the invoice is its own reply.
 */
public record JobReply(
		Long id,
		String number,
		String jobTitle,
		String customerName,
		String customerPhone,
		LocalDate dueDate,
		String notes,
		String state,
		/** pending, production, ready, completed or cancelled. */
		String group,
		String stageNow,
		List<String> services,
		long pieces,
		/** What the quotation had, for Edit job's "order was 60 pcs". */
		long orderPieces,
		String handoverPlan,
		String handedOverHow,
		String handedOverVia,
		String trackingNumber,
		/** Where a Sent out order went. */
		String deliveryAddress,
		/** The customer's address, the Sent out default. */
		String customerAddress,
		Instant handedOverAt,
		String handedOverBy,
		Instant confirmedAt,
		String publicToken,
		List<Stage> stages,
		List<Row> rows,
		boolean rowsTyped,
		/** The quotation's material, for the job sheet. */
		String material,
		Long version) {

	public record Stage(Long id, int position, String label, LocalDate targetDate, Instant startedAt,
			String startedBy, Instant finishedAt, String finishedBy, Long assignedToId, String assignedTo) {
	}

	public record Row(String variant, String size, int quantity, String name, String number) {
	}

	public static JobReply of(JobService.JobView view) {
		var job = view.job();
		return new JobReply(job.id(), job.number(), job.jobTitle(), job.customerName(), job.customerPhone(),
				job.dueDate(), job.notes(), job.state(), view.group().code(), view.stageNow(), view.services(),
				view.pieces(), view.orderPieces(), job.handoverPlan(), job.handedOverHow(), job.handedOverVia(),
				job.trackingNumber(), job.deliveryAddress(), view.customerAddress(), job.handedOverAt(), view.nameOf(job.handedOverBy()), job.confirmedAt(),
				job.publicToken(),
				view.stages().stream().map(stage -> new Stage(stage.id(), stage.position(), stage.label(),
						stage.targetDate(), stage.startedAt(), view.nameOf(stage.startedBy()), stage.finishedAt(),
						view.nameOf(stage.finishedBy()), stage.assignedTo(), view.nameOf(stage.assignedTo()))).toList(),
				view.rows().stream().map(row -> new Row(row.variant(), row.size(), row.quantity(), row.name(),
						row.number())).toList(),
				view.rowsTyped(), view.material(), job.version());
	}

}
