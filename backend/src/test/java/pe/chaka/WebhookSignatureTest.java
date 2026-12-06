package pe.chaka;

import static org.junit.jupiter.api.Assertions.*;

import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;

class WebhookSignatureTest {
  private final String secret = "test-only-signing-secret-2026",
      request = "request-id-for-test",
      id = "12345678";

  private String signed(long ts) throws Exception {
    var m = Mac.getInstance("HmacSHA256");
    m.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
    return "ts="
        + ts
        + ",v1="
        + HexFormat.of()
            .formatHex(
                m.doFinal(
                    ("id:" + id + ";request-id:" + request + ";ts:" + ts + ";")
                        .getBytes(StandardCharsets.UTF_8)));
  }

  @Test
  void acceptsOlderAuthenticRetry() throws Exception {
    long now = Accounts.now();
    String signature = signed(now - 86400000);
    assertDoesNotThrow(() -> BillingService.validateSignature(id, request, signature, secret, now));
  }

  @Test
  void rejectsTamperingAndFutureSignature() throws Exception {
    long now = Accounts.now();
    String signature = signed(now), future = signed(now + 600000);
    assertThrows(
        ApiException.class,
        () -> BillingService.validateSignature("99999999", request, signature, secret, now));
    assertThrows(
        ApiException.class,
        () -> BillingService.validateSignature(id, request, future, secret, now));
  }
}
