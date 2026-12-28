package my.lllprint.server.job;

import java.util.List;

/**
 * Where a job is, worked out from its stages and its hand over every time, so
 * it can never disagree with them. Plain logic with nothing else running, so it
 * is tested on its own.
 *
 * <p>The groups are the chips on canvas-F Jobs.html: Pending (nothing started),
 * In production (a stage started), Ready (every stage finished, not handed over
 * yet), Completed (handed over) and Cancelled.
 */
public final class JobProgress {

	public enum Group {

		PENDING("pending"),
		PRODUCTION("production"),
		READY("ready"),
		COMPLETED("completed"),
		CANCELLED("cancelled");

		private final String code;

		Group(String code) {
			this.code = code;
		}

		public String code() {
			return code;
		}

	}

	/** The plain facts this needs about one stage. */
	public record Stage(String label, boolean started, boolean finished) {
	}

	/** Only the facts about the job itself that matter here. */
	public record Facts(boolean cancelled, String handedOverHow, String handedOverVia, String handoverPlan) {
	}

	private JobProgress() {
	}

	public static Group groupOf(Facts job, List<Stage> stages) {
		if (job.cancelled()) {
			return Group.CANCELLED;
		}
		if (job.handedOverHow() != null) {
			return Group.COMPLETED;
		}
		if (stages.stream().allMatch(Stage::finished)) {
			return Group.READY;
		}
		if (stages.stream().anyMatch(Stage::started)) {
			return Group.PRODUCTION;
		}
		return Group.PENDING;
	}

	/** The word on the job's badge: the stage in progress, or what comes next. */
	public static String stageNow(Facts job, List<Stage> stages) {
		return switch (groupOf(job, stages)) {
			case CANCELLED -> "Cancelled";
			case COMPLETED -> "collected".equals(job.handedOverHow()) ? "Collected"
					: job.handedOverVia() == null ? "Sent out" : "Sent out · " + job.handedOverVia();
			case READY -> "collect".equals(job.handoverPlan()) ? "Ready for collection" : "Ready to go out";
			case PENDING -> "Order received";
			case PRODUCTION -> stages.stream()
					.filter(stage -> stage.started() && !stage.finished())
					.map(Stage::label)
					.findFirst()
					// Between two stages: the last one finished is where it is.
					.orElseGet(() -> stages.stream().filter(Stage::finished).reduce((first, last) -> last)
							.map(Stage::label).orElse("Order received"));
		};
	}

}
