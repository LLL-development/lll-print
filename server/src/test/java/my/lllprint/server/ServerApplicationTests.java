package my.lllprint.server;

import java.security.SecureRandom;
import java.util.Base64;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

@SpringBootTest
class ServerApplicationTests {

	@DynamicPropertySource
	static void aSecretJustForThisRun(DynamicPropertyRegistry registry) {
		// Made up on the spot, so no signing secret is ever committed (SEC-4).
		byte[] bytes = new byte[48];
		new SecureRandom().nextBytes(bytes);
		registry.add("lllprint.sign-in.token-secret",
				() -> Base64.getUrlEncoder().withoutPadding().encodeToString(bytes));
	}

	@Test
	void contextLoads() {
	}

}
