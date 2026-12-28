package my.lllprint.server.invoice;

/**
 * How much of an invoice has been paid, and what that makes it.
 *
 * <p>Plain arithmetic on whole sen with nothing else running, so it is tested
 * on its own. The invoice's state is always worked out here from its payments
 * and never stored, so the two cannot disagree.
 */
public record PaidSoFar(long totalSen, long paidSen) {

	public enum State {

		UNPAID("unpaid"),
		PART_PAID("part_paid"),
		PAID("paid");

		private final String code;

		State(String code) {
			this.code = code;
		}

		public String code() {
			return code;
		}

	}

	public PaidSoFar {
		if (totalSen < 0 || paidSen < 0) {
			throw new IllegalArgumentException("money below zero");
		}
	}

	/** What is still to collect. Never below zero. */
	public long balanceSen() {
		return Math.max(0, totalSen - paidSen);
	}

	public State state() {
		if (paidSen >= totalSen) {
			return State.PAID;
		}
		return paidSen == 0 ? State.UNPAID : State.PART_PAID;
	}

}
