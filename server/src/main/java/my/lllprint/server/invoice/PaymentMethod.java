package my.lllprint.server.invoice;

import java.util.Optional;

/** How the money came in. The three the Confirm order board offers. */
public enum PaymentMethod {

	BANK_TRANSFER("bank_transfer"),
	DUITNOW("duitnow"),
	CASH("cash");

	private final String code;

	PaymentMethod(String code) {
		this.code = code;
	}

	public String code() {
		return code;
	}

	public static Optional<PaymentMethod> find(String code) {
		for (PaymentMethod method : values()) {
			if (method.code.equals(code)) {
				return Optional.of(method);
			}
		}
		return Optional.empty();
	}

}
