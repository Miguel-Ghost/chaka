package pe.chaka;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.*;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.*;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
      "chaka.origin=https://chaka.test", "chaka.mail-mode=local", "chaka.billing-mode=mercadopago",
      "chaka.mp-token=test-only-not-a-real-key",
          "chaka.mp-secret=test-webhook-secret-not-a-real-credential-1234", "chaka.mp-live=false",
      "chaka.ai-mode=openai", "chaka.ai-key=test-only-not-a-real-key", "chaka.ai-model=test-model",
      "chaka.bootstrap-email=admin@chaka.test",
          "chaka.bootstrap-password=Only-a-test-password-2026!"
    })
@ActiveProfiles("test")
class ProductionFlowTest {
  @LocalServerPort int port;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate db;
  @Autowired RequestGuard requestGuard;
  @Autowired FakePayment payment;
  @Autowired FakeAi ai;

  @DynamicPropertySource
  static void database(DynamicPropertyRegistry r) {
    r.add(
        "spring.datasource.url",
        () ->
            System.getenv()
                .getOrDefault(
                    "CHAKA_TEST_DATABASE_URL",
                    "jdbc:h2:mem:chaka_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1"));
    r.add(
        "spring.datasource.username",
        () -> System.getenv().getOrDefault("CHAKA_TEST_DATABASE_USER", "sa"));
    r.add(
        "spring.datasource.password",
        () -> System.getenv().getOrDefault("CHAKA_TEST_DATABASE_PASSWORD", ""));
  }

  @BeforeEach
  void clearRateBuckets() {
    ((com.github.benmanes.caffeine.cache.Cache<?, ?>)
            org.springframework.test.util.ReflectionTestUtils.getField(requestGuard, "limits"))
        .invalidateAll();
  }

  static final String PASSWORD = "A-private-test-password-2026!";

  @Test
  void demoAccessIsUnavailableOutsideDemoProfile() throws Exception {
    assertEquals(404, new Client().call("POST", "/api/auth/demo", Map.of("name", "Invitado")).status);
  }

  @TestConfiguration
  static class Fakes {
    @Bean
    @Primary
    FakePayment fakePayment() {
      return new FakePayment();
    }

    @Bean
    @Primary
    FakeAi fakeAi() {
      return new FakeAi();
    }
  }

  static class FakePayment implements PaymentGateway {
    final AtomicReference<JsonNode> next = new AtomicReference<>();
    final ObjectMapper mapper = new ObjectMapper();

    public JsonNode preference(String id, Map<String, Object> body) {
      return mapper.valueToTree(
          Map.of(
              "id",
              "pref-" + id,
              "init_point",
              "https://www.mercadopago.com.pe/checkout/v1/redirect?pref_id=" + id,
              "sandbox_init_point",
              "https://sandbox.mercadopago.com.pe/checkout/v1/redirect?pref_id=" + id));
    }

    public JsonNode payment(String id) {
      return next.get();
    }
  }

  static class FakeAi implements AiGateway {
    boolean failing;

    public ObjectNode respond(String text, String posture) {
      if (failing) throw new ApiException(503, "AI_UNAVAILABLE", "Prueba de fallo.");
      return new ObjectMapper()
          .createObjectNode()
          .put("reply", "¿Qué evidencia revisarás al terminar la prueba?")
          .put("strength", "Explicaste tu interés con claridad.")
          .put("improvement", "Propón un siguiente paso pequeño.")
          .put("guided", false)
          .put("pause", false);
    }
  }

  record Response(int status, JsonNode body, byte[] bytes, HttpResponse<byte[]> raw) {}

  class Client {
    final HttpClient http =
        HttpClient.newBuilder()
            .cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL))
            .connectTimeout(Duration.ofSeconds(5))
            .build();
    String csrf;
    String id, email;

    Response call(String method, String path, Object body) throws Exception {
      return call(method, path, body, true, Map.of());
    }

    Response call(
        String method, String path, Object body, boolean protect, Map<String, String> extra)
        throws Exception {
      if (protect && !method.equals("GET") && csrf == null)
        csrf = call("GET", "/api/auth/csrf", null, false, Map.of()).body.path("token").asText();
      var builder =
          HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
              .timeout(Duration.ofSeconds(30));
      if (body != null) builder.header("Content-Type", "application/json");
      if (protect && !method.equals("GET")) builder.header("X-CSRF-TOKEN", csrf);
      extra.forEach(builder::header);
      builder.method(
          method,
          body == null
              ? HttpRequest.BodyPublishers.noBody()
              : HttpRequest.BodyPublishers.ofByteArray(json.writeValueAsBytes(body)));
      var r = http.send(builder.build(), HttpResponse.BodyHandlers.ofByteArray());
      JsonNode parsed =
          r.headers().firstValue("Content-Type").orElse("").contains("application/json")
              ? json.readTree(r.body())
              : json.createObjectNode();
      return new Response(r.statusCode(), parsed, r.body(), r);
    }

    Client register() throws Exception {
      email = "user-" + UUID.randomUUID() + "@chaka.test";
      var r =
          call(
              "POST",
              "/api/auth/register",
              Map.of("email", email, "password", PASSWORD, "name", "Participante", "terms", true));
      assertEquals(201, r.status, r.body.toString());
      id = r.body.path("id").asText();
      return this;
    }

    void login() throws Exception {
      csrf = null;
      var r = call("POST", "/api/auth/login", Map.of("email", email, "password", PASSWORD));
      assertEquals(200, r.status, r.body.toString());
      id = r.body.path("id").asText();
    }

    void verify() throws Exception {
      String body =
          db.queryForObject(
              "SELECT body FROM mail_outbox WHERE recipient=? AND subject='Verifica tu correo en"
                  + " Chaka' ORDER BY created_at DESC LIMIT 1",
              String.class,
              email);
      String token = body.split("token=")[1].split("\\s")[0];
      assertEquals(200, call("POST", "/api/auth/verify", Map.of("token", token)).status);
    }

    Response sync(Object... actions) throws Exception {
      return call("POST", "/api/sync", Map.of("ownerId", id, "actions", List.of(actions)));
    }

    void complete() throws Exception {
      for (int day = 1; day <= 7; day++)
        assertEquals(
            200, sync(action("complete", Map.of("day", day, "note", "Una reflexión"))).status);
    }
  }

  Map<String, Object> action(String type, Object payload) {
    return Map.of(
        "id",
        UUID.randomUUID().toString(),
        "type",
        type,
        "payload",
        payload,
        "createdAt",
        "2026-12-06T12:00:00Z");
  }

  Client admin() throws Exception {
    Client c = new Client();
    c.email = "admin@chaka.test";
    var r =
        c.call(
            "POST",
            "/api/auth/login",
            Map.of("email", c.email, "password", "Only-a-test-password-2026!"));
    assertEquals(200, r.status, r.body.toString());
    c.id = r.body.path("id").asText();
    return c;
  }

  byte[] png() {
    return new byte[] {(byte) 137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 1};
  }

  Map<String, Object> upload(String id) {
    return action(
        "submission",
        Map.of(
            "id",
            id,
            "name",
            "propuesta.png",
            "mime",
            "image/png",
            "fileData",
            Base64.getEncoder().encodeToString(png())));
  }

  @Test
  void accountSecurityCsrfAndVerification() throws Exception {
    Client anonymous = new Client();
    assertEquals(401, anonymous.call("GET", "/api/state", null).status);
    assertEquals(
        403,
        anonymous.call(
                "POST", "/api/auth/register", Map.of("email", "nobody@chaka.test"), false, Map.of())
            .status);
    Client c = new Client().register();
    assertFalse(c.call("GET", "/api/auth/me", null).body.path("verified").asBoolean());
    assertEquals(403, c.sync(upload(UUID.randomUUID().toString())).status);
    c.verify();
    assertTrue(c.call("GET", "/api/auth/me", null).body.path("verified").asBoolean());
    assertEquals(403, c.call("GET", "/api/admin/users", null).status);
    assertEquals(403, c.call("GET", "/api/reviews", null).status);
    var cookies = c.call("GET", "/api/auth/csrf", null).raw.headers().allValues("Set-Cookie");
    assertTrue(cookies.isEmpty() || cookies.stream().allMatch(s -> s.contains("HttpOnly")));
  }

  @Test
  void identityIdempotencyAndAtomicBatches() throws Exception {
    Client a = new Client().register(), b = new Client().register();
    a.verify();
    var once = action("practice", Map.of());
    assertEquals(200, a.sync(once).status);
    assertEquals(200, a.sync(once).status);
    assertEquals(1, a.call("GET", "/api/state", null).body.path("practiceCount").asInt());
    var changed = new LinkedHashMap<>(once);
    changed.put("payload", Map.of("changed", true));
    assertEquals(409, a.sync(changed).status);
    assertEquals(
        409,
        a.call(
                "POST",
                "/api/sync",
                Map.of("ownerId", b.id, "actions", List.of(action("practice", Map.of()))))
            .status);
    String file = UUID.randomUUID().toString();
    assertEquals(400, a.sync(upload(file), action("complete", Map.of("day", 7))).status);
    assertEquals(
        0, db.queryForObject("SELECT COUNT(*) FROM submissions WHERE id=?", Integer.class, file));
    assertEquals(0, a.call("GET", "/api/state", null).body.path("completed").size());
    assertEquals(0, b.call("GET", "/api/state", null).body.path("practiceCount").asInt());
  }

  @Test
  void privateFilesReviewsAndPersistentSessions() throws Exception {
    Client a = new Client().register(), other = new Client().register();
    a.verify();
    String file = UUID.randomUUID().toString();
    assertEquals(200, a.sync(upload(file)).status);
    assertArrayEquals(png(), a.call("GET", "/api/submissions/" + file + "/file", null).bytes);
    assertEquals(404, other.call("GET", "/api/submissions/" + file + "/file", null).status);
    Client reviewer = new Client().register(), admin = admin();
    assertEquals(
        200,
        admin.call("POST", "/api/admin/users/" + reviewer.id + "/role", Map.of("role", "REVIEWER"))
            .status);
    reviewer.login();
    assertEquals(200, reviewer.call("GET", "/api/reviews", null).status);
    assertEquals(
        200,
        reviewer.call(
                "POST",
                "/api/reviews",
                Map.of(
                    "submissionId",
                    file,
                    "strength",
                    "La propuesta conserva una forma reconocible.",
                    "improvement",
                    "Prueba una frase secundaria más grande."))
            .status);
    assertTrue(
        a.call("GET", "/api/state", null)
            .body
            .path("submissions")
            .get(0)
            .path("review")
            .path("strength")
            .asText()
            .contains("propuesta"));
    assertTrue(
        db.queryForObject(
                "SELECT COUNT(*) FROM SPRING_SESSION WHERE PRINCIPAL_NAME=?", Integer.class, a.id)
            > 0);
  }

  @Test
  void resetIsSingleUseAndRevokesSessions() throws Exception {
    Client a = new Client().register();
    Client second = new Client();
    second.email = a.email;
    second.login();
    assertEquals(200, a.call("POST", "/api/auth/forgot", Map.of("email", a.email)).status);
    String
        mail =
            db.queryForObject(
                "SELECT body FROM mail_outbox WHERE recipient=? AND subject='Recupera tu acceso a"
                    + " Chaka' ORDER BY created_at DESC LIMIT 1",
                String.class,
                a.email),
        token = mail.split("token=")[1].split("\\s")[0];
    Client recovery = new Client();
    assertEquals(
        200,
        recovery.call(
                "POST",
                "/api/auth/reset",
                Map.of("token", token, "password", "A-new-test-password-2026!"))
            .status);
    recovery.csrf = null;
    assertEquals(
        400,
        recovery.call("POST", "/api/auth/reset", Map.of("token", token, "password", PASSWORD))
            .status);
    assertEquals(401, second.call("GET", "/api/auth/me", null).status);
    assertEquals(
        401,
        recovery.call("POST", "/api/auth/login", Map.of("email", a.email, "password", PASSWORD))
            .status);
    assertEquals(
        200,
        recovery.call(
                "POST",
                "/api/auth/login",
                Map.of("email", a.email, "password", "A-new-test-password-2026!"))
            .status);
  }

  @Test
  void realPaymentRulesIdempotencyPauseAndRevocation() throws Exception {
    Client c = new Client().register();
    c.verify();
    assertEquals(
        400,
        c.call(
                "POST",
                "/api/billing/checkout",
                Map.of("plan", "monthly", "requestId", UUID.randomUUID().toString()))
            .status);
    c.complete();
    String request = UUID.randomUUID().toString();
    var order =
        c.call("POST", "/api/billing/checkout", Map.of("plan", "monthly", "requestId", request));
    assertEquals(200, order.status, order.body.toString());
    String orderId = order.body.path("orderId").asText();
    assertEquals(
        orderId,
        c.call("POST", "/api/billing/checkout", Map.of("plan", "monthly", "requestId", request))
            .body
            .path("orderId")
            .asText());
    assertEquals(400, c.sync(action("subscribe", Map.of("plan", "monthly"))).status);
    assertEquals(403, c.call("GET", "/api/library/marca", null).status);
    String paymentId = "1234567890123";
    payment.next.set(
        json.valueToTree(
            Map.of(
                "id",
                paymentId,
                "external_reference",
                orderId,
                "transaction_amount",
                12,
                "currency_id",
                "PEN",
                "live_mode",
                false,
                "status",
                "approved")));
    Client webhook = new Client();
    String req = UUID.randomUUID().toString(),
        ts = String.valueOf(Accounts.now()),
        sig = signature(paymentId, req, ts);
    var body = Map.of("type", "payment", "data", Map.of("id", paymentId));
    assertEquals(
        401,
        webhook.call(
                "POST",
                "/api/billing/webhook?data.id=" + paymentId,
                body,
                false,
                Map.of("X-Request-Id", req, "X-Signature", "ts=" + ts + ",v1=" + "0".repeat(64)))
            .status);
    var headers = Map.of("X-Request-Id", req, "X-Signature", "ts=" + ts + ",v1=" + sig);
    assertEquals(
        200,
        webhook.call("POST", "/api/billing/webhook?data.id=" + paymentId, body, false, headers)
            .status);
    long expires =
        c.call("GET", "/api/state", null).body.path("subscription").path("expiresAt").asLong();
    assertTrue(expires > Accounts.now());
    assertEquals(
        200,
        webhook.call("POST", "/api/billing/webhook?data.id=" + paymentId, body, false, headers)
            .status);
    assertEquals(
        expires,
        c.call("GET", "/api/state", null).body.path("subscription").path("expiresAt").asLong());
    assertEquals(200, c.call("GET", "/api/library/marca", null).status);
    assertEquals(200, c.sync(action("pause", Map.of("paused", true))).status);
    assertEquals(400, c.sync(action("labComplete", Map.of("course", "marca", "day", 1))).status);
    db.update("UPDATE billing_orders SET paused_at=paused_at-60000 WHERE id=?", orderId);
    assertEquals(200, c.sync(action("pause", Map.of("paused", false))).status);
    assertTrue(
        c.call("GET", "/api/state", null).body.path("subscription").path("expiresAt").asLong()
            >= expires + 60000);
    assertEquals(200, c.sync(action("labComplete", Map.of("course", "marca", "day", 1))).status);
    payment.next.set(
        json.valueToTree(
            Map.of(
                "id",
                paymentId,
                "external_reference",
                orderId,
                "transaction_amount",
                12,
                "currency_id",
                "PEN",
                "live_mode",
                false,
                "status",
                "refunded")));
    assertEquals(
        200,
        webhook.call("POST", "/api/billing/webhook?data.id=" + paymentId, body, false, headers)
            .status);
    assertTrue(c.call("GET", "/api/state", null).body.path("subscription").isNull());
    assertEquals(403, c.call("GET", "/api/library/marca", null).status);
  }

  @Test
  void practiceConsentQuotaAndFallback() throws Exception {
    Client c = new Client().register();
    c.verify();
    var guided =
        c.call(
            "POST",
            "/api/practice",
            Map.of(
                "text",
                "Quiero explorar diseño una semana",
                "posture",
                "negociador",
                "aiConsent",
                false));
    assertEquals(200, guided.status);
    assertTrue(guided.body.path("guided").asBoolean());
    ai.failing = true;
    var fallback =
        c.call(
            "POST",
            "/api/practice",
            Map.of(
                "text",
                "Quiero probar diseño una semana",
                "posture",
                "negociador",
                "aiConsent",
                true));
    assertTrue(fallback.body.path("fallback").asBoolean());
    ai.failing = false;
    for (int i = 0; i < 5; i++)
      assertEquals(
          200,
          c.call(
                  "POST",
                  "/api/practice",
                  Map.of(
                      "text",
                      "Quiero explorar una semana",
                      "posture",
                      "apoyador",
                      "aiConsent",
                      true))
              .status);
    assertEquals(
        429,
        c.call(
                "POST",
                "/api/practice",
                Map.of(
                    "text", "Quiero explorar una semana", "posture", "apoyador", "aiConsent", true))
            .status);
    assertTrue(
        c.call(
                "POST",
                "/api/practice",
                Map.of("text", "no quiero vivir", "posture", "apoyador", "aiConsent", true))
            .body
            .path("pause")
            .asBoolean());
  }

  @Test
  void deletionRequiresPasswordAndRemovesContent() throws Exception {
    Client c = new Client().register();
    c.verify();
    String file = UUID.randomUUID().toString();
    assertEquals(200, c.sync(upload(file)).status);
    assertEquals(
        400, c.call("DELETE", "/api/account", Map.of("password", "wrong-password")).status);
    assertEquals(200, c.call("DELETE", "/api/account", Map.of("password", PASSWORD)).status);
    assertEquals(
        0, db.queryForObject("SELECT COUNT(*) FROM accounts WHERE id=?", Integer.class, c.id));
    assertEquals(
        0, db.queryForObject("SELECT COUNT(*) FROM submissions WHERE id=?", Integer.class, file));
    assertEquals(401, c.call("GET", "/api/state", null).status);
  }

  @Test
  void rateLimitsAuthRequests() throws Exception {
    Client c = new Client();
    for (int i = 0; i < 20; i++)
      assertEquals(
          200, c.call("POST", "/api/auth/forgot", Map.of("email", "absent@chaka.test")).status);
    assertEquals(
        429, c.call("POST", "/api/auth/forgot", Map.of("email", "absent@chaka.test")).status);
  }

  String signature(String id, String request, String ts) throws Exception {
    var h = Mac.getInstance("HmacSHA256");
    h.init(
        new SecretKeySpec(
            "test-webhook-secret-not-a-real-credential-1234".getBytes(StandardCharsets.UTF_8),
            "HmacSHA256"));
    return HexFormat.of()
        .formatHex(
            h.doFinal(
                ("id:" + id + ";request-id:" + request + ";ts:" + ts + ";")
                    .getBytes(StandardCharsets.UTF_8)));
  }
}
