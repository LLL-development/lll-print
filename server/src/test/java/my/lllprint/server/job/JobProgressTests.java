package my.lllprint.server.job;

import java.util.List;

import my.lllprint.server.job.JobProgress.Facts;
import my.lllprint.server.job.JobProgress.Group;
import my.lllprint.server.job.JobProgress.Stage;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Where a job is, from its stages and its hand over (canvas-F Jobs.html chips).
 * Plain logic, so no database is needed.
 */
class JobProgressTests {

	private static final Facts ACTIVE = new Facts(false, null, null, null);

	private static Stage waiting(String label) {
		return new Stage(label, false, false);
	}

	private static Stage doing(String label) {
		return new Stage(label, true, false);
	}

	private static Stage done(String label) {
		return new Stage(label, true, true);
	}

	@Test
	void nothingStartedIsPendingAndReadsOrderReceived() {
		List<Stage> stages = List.of(waiting("Printing"), waiting("Sewing"));

		assertThat(JobProgress.groupOf(ACTIVE, stages)).isEqualTo(Group.PENDING);
		assertThat(JobProgress.stageNow(ACTIVE, stages)).isEqualTo("Order received");
	}

	@Test
	void aStageInProgressIsInProductionAndNamesThatStage() {
		List<Stage> stages = List.of(done("Printing"), doing("Sewing"), waiting("Packing"));

		assertThat(JobProgress.groupOf(ACTIVE, stages)).isEqualTo(Group.PRODUCTION);
		assertThat(JobProgress.stageNow(ACTIVE, stages)).isEqualTo("Sewing");
	}

	@Test
	void betweenTwoStagesItNamesTheLastOneFinished() {
		List<Stage> stages = List.of(done("Printing"), waiting("Sewing"));

		assertThat(JobProgress.groupOf(ACTIVE, stages)).isEqualTo(Group.PRODUCTION);
		assertThat(JobProgress.stageNow(ACTIVE, stages)).isEqualTo("Printing");
	}

	@Test
	void everyStageFinishedIsReadyAndFollowsTheHandOverPlan() {
		List<Stage> stages = List.of(done("Printing"), done("Sewing"));

		assertThat(JobProgress.groupOf(ACTIVE, stages)).isEqualTo(Group.READY);
		assertThat(JobProgress.stageNow(ACTIVE, stages)).isEqualTo("Ready to go out");
		assertThat(JobProgress.stageNow(new Facts(false, null, null, "collect"), stages))
				.isEqualTo("Ready for collection");
	}

	@Test
	void aJobWithNoStagesIsReadyToHandOver() {
		assertThat(JobProgress.groupOf(ACTIVE, List.of())).isEqualTo(Group.READY);
	}

	@Test
	void handedOverIsCompleted() {
		List<Stage> stages = List.of(done("Printing"));

		Facts sent = new Facts(false, "sent_out", "J&T Express", null);
		Facts collected = new Facts(false, "collected", null, null);

		assertThat(JobProgress.groupOf(sent, stages)).isEqualTo(Group.COMPLETED);
		assertThat(JobProgress.stageNow(sent, stages)).isEqualTo("Sent out · J&T Express");
		assertThat(JobProgress.stageNow(collected, stages)).isEqualTo("Collected");
	}

	@Test
	void cancelledWinsOverEverythingElse() {
		Facts cancelled = new Facts(true, null, null, null);

		assertThat(JobProgress.groupOf(cancelled, List.of(doing("Printing")))).isEqualTo(Group.CANCELLED);
		assertThat(JobProgress.stageNow(cancelled, List.of())).isEqualTo("Cancelled");
	}

}
