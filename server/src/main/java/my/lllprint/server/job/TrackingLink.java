package my.lllprint.server.job;

import java.security.SecureRandom;
import java.util.Base64;

/**
 * A link the customer opens without signing in. Long and random, so counting
 * up from one job to the next reaches nothing (SEC-5), the same as the
 * quotation's own link.
 */
public final class TrackingLink {

	private static final SecureRandom RANDOM = new SecureRandom();

	private static final int LINK_BYTES = 32;

	private TrackingLink() {
	}

	public static String aLinkNobodyCanGuess() {
		byte[] bytes = new byte[LINK_BYTES];
		RANDOM.nextBytes(bytes);
		return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
	}

}
