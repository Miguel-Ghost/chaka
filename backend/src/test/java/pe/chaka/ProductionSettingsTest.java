package pe.chaka;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

class ProductionSettingsTest {
  private MockEnvironment valid() {
    var e =
        new MockEnvironment()
            .withProperty("chaka.origin", "https://app.chaka.test")
            .withProperty("spring.datasource.url", "jdbc:postgresql://db/chaka")
            .withProperty("spring.datasource.password", "a-long-random-test-password-2026")
            .withProperty("spring.mail.host", "smtp.chaka.test")
            .withProperty("spring.mail.username", "test-user")
            .withProperty("spring.mail.password", "test-mail-credential")
            .withProperty("chaka.mail-mode", "smtp")
            .withProperty("chaka.support-email", "support@chaka.test")
            .withProperty("chaka.mail-from", "Chaka <mail@chaka.test>")
            .withProperty("chaka.billing-mode", "disabled")
            .withProperty("chaka.ai-mode", "guided");
    e.setActiveProfiles("prod");
    e.withProperty("chaka.rate-limit-store", "redis")
        .withProperty("spring.data.redis.password", "a-long-test-only-redis-password-2026");
    return e;
  }

  @Test
  void acceptsConfiguredProduction() {
    assertDoesNotThrow(() -> new Settings(valid()).validate());
  }

  @Test
  void rejectsHttpAndLocalDatabase() {
    assertThrows(
        IllegalStateException.class,
        () ->
            new Settings(valid().withProperty("chaka.origin", "http://app.chaka.test")).validate());
    assertThrows(
        IllegalStateException.class,
        () ->
            new Settings(valid().withProperty("spring.datasource.url", "jdbc:h2:mem:test"))
                .validate());
  }

  @Test
  void rejectsMissingMailAndWeakDatabaseSecret() {
    assertThrows(
        IllegalStateException.class,
        () -> new Settings(valid().withProperty("chaka.mail-mode", "local")).validate());
    assertThrows(
        IllegalStateException.class,
        () -> new Settings(valid().withProperty("spring.datasource.password", "123")).validate());
  }

  @Test
  void rejectsEnabledIntegrationsWithoutCredentials() {
    assertThrows(
        IllegalStateException.class,
        () -> new Settings(valid().withProperty("chaka.billing-mode", "mercadopago")).validate());
    assertThrows(
        IllegalStateException.class,
        () -> new Settings(valid().withProperty("chaka.ai-mode", "openai")).validate());
  }
}
