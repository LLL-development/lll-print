package my.lllprint.server.invoice;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * How much of an invoice is paid, tested on its own with nothing else running.
 * This is the one server test in build step 1 that needs no database.
 */
class PaidSoFarTests {

	@Test
	void nothing_paid_yet_is_unpaid_with_the_whole_total_to_collect() {
		PaidSoFar paid = new PaidSoFar(64000, 0);

		assertThat(paid.state()).isEqualTo(PaidSoFar.State.UNPAID);
		assertThat(paid.balanceSen()).isEqualTo(64000);
	}

	@Test
	void a_fifty_percent_deposit_is_part_paid() {
		PaidSoFar paid = new PaidSoFar(64000, 32000);

		assertThat(paid.state()).isEqualTo(PaidSoFar.State.PART_PAID);
		assertThat(paid.balanceSen()).isEqualTo(32000);
	}

	@Test
	void the_full_amount_is_paid_with_nothing_left() {
		PaidSoFar paid = new PaidSoFar(64000, 64000);

		assertThat(paid.state()).isEqualTo(PaidSoFar.State.PAID);
		assertThat(paid.balanceSen()).isZero();
	}

	@Test
	void paying_more_than_the_total_never_shows_a_balance_below_zero() {
		assertThat(new PaidSoFar(64000, 70000).balanceSen()).isZero();
	}

	@Test
	void the_codes_are_the_ones_the_screens_read() {
		assertThat(PaidSoFar.State.UNPAID.code()).isEqualTo("unpaid");
		assertThat(PaidSoFar.State.PART_PAID.code()).isEqualTo("part_paid");
		assertThat(PaidSoFar.State.PAID.code()).isEqualTo("paid");
	}

	@Test
	void money_below_zero_is_not_a_thing() {
		assertThatThrownBy(() -> new PaidSoFar(-1, 0)).isInstanceOf(IllegalArgumentException.class);
		assertThatThrownBy(() -> new PaidSoFar(100, -1)).isInstanceOf(IllegalArgumentException.class);
	}

}
