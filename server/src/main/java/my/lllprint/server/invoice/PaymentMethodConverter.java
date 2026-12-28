package my.lllprint.server.invoice;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

/** Keeps the stored value as one of the three names in the check constraint. */
@Converter(autoApply = true)
public class PaymentMethodConverter implements AttributeConverter<PaymentMethod, String> {

	@Override
	public String convertToDatabaseColumn(PaymentMethod method) {
		return method == null ? null : method.code();
	}

	@Override
	public PaymentMethod convertToEntityAttribute(String code) {
		return code == null ? null
				: PaymentMethod.find(code).orElseThrow(
						() -> new IllegalArgumentException("not a payment method: " + code));
	}

}
