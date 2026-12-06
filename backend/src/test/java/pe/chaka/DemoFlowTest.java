package pe.chaka;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import java.net.*;
import java.net.http.*;
import java.time.Duration;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.context.ActiveProfiles;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
    "spring.datasource.url=jdbc:h2:mem:chaka_demo_test;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
    "server.servlet.session.cookie.secure=false"
})
@ActiveProfiles("demo")
class DemoFlowTest {
  @LocalServerPort int port;
  @Autowired ObjectMapper json;
  @Autowired JdbcTemplate db;

  record Response(int status, JsonNode body) {}

  class Client {
    final HttpClient http = HttpClient.newBuilder()
        .cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL)).build();
    String id;
    Response call(String method, String path, Object body, boolean csrf) throws Exception {
      var request = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path)).timeout(Duration.ofSeconds(30));
      if (csrf && !method.equals("GET")) request.header("X-CSRF-TOKEN", call("GET", "/api/auth/csrf", null, false).body.path("token").asText());
      if (body != null) request.header("Content-Type", "application/json");
      request.method(method, body == null ? HttpRequest.BodyPublishers.noBody() : HttpRequest.BodyPublishers.ofByteArray(json.writeValueAsBytes(body)));
      var response = http.send(request.build(), HttpResponse.BodyHandlers.ofByteArray());
      return new Response(response.statusCode(), json.readTree(response.body()));
    }
    Response call(String method, String path, Object body) throws Exception { return call(method, path, body, true); }
    Client enter() throws Exception {
      var result = call("POST", "/api/auth/demo", Map.of("name", "Explorador"));
      assertEquals(200, result.status, result.body.toString());
      assertEquals("STUDENT", result.body.path("role").asText());
      assertTrue(result.body.path("verified").asBoolean());
      assertTrue(result.body.path("email").asText().endsWith("@demo.chaka.invalid"));
      id = result.body.path("id").asText();
      return this;
    }
  }

  @Test void guestSessionUsesSyntheticIdentityAndNoEmail() throws Exception {
    Client guest = new Client().enter();
    assertEquals(guest.id, guest.call("GET", "/api/auth/me", null).body.path("id").asText());
    assertEquals(guest.id, guest.call("POST", "/api/auth/demo", Map.of()).body.path("id").asText());
    var config = guest.call("GET", "/api/config", null).body;
    assertTrue(config.path("demo").asBoolean());
    assertFalse(config.path("billingEnabled").asBoolean());
    assertFalse(config.path("aiEnabled").asBoolean());
    assertFalse(config.path("localMailbox").asBoolean());
    assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM mail_outbox", Integer.class));
    assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM accounts WHERE role <> 'STUDENT'", Integer.class));
    assertEquals(403, guest.call("GET", "/api/admin/team", null).status);
    assertEquals(200, guest.call("POST", "/api/auth/logout", Map.of()).status);
    assertEquals(401, guest.call("GET", "/api/state", null).status);
  }

  @Test void guestUploadsAndOnlyReviewsOwnExample() throws Exception {
    Client owner = new Client().enter(), other = new Client().enter();
    String fileId = UUID.randomUUID().toString();
    var action = Map.of("id", UUID.randomUUID().toString(), "type", "submission", "payload", Map.of(
        "id", fileId, "name", "ejemplo.png", "mime", "image/png", "fileData", "iVBORw0KGgoAAAAB"));
    assertEquals(200, owner.call("POST", "/api/sync", Map.of("ownerId", owner.id, "actions", List.of(action))).status);
    assertEquals(404, other.call("POST", "/api/demo/review", Map.of("submissionId", fileId)).status);
    assertEquals(404, other.call("GET", "/api/submissions/" + fileId + "/file", null).status);
    assertEquals(200, owner.call("POST", "/api/demo/review", Map.of("submissionId", fileId)).status);
    var review = owner.call("GET", "/api/state", null).body.path("submissions").get(0).path("review");
    assertTrue(review.path("strength").asText().contains("Ejemplo de demostración"));
    assertTrue(review.path("improvement").asText().contains("no una evaluación"));
    assertEquals(403, owner.call("GET", "/api/reviews", null).status);
  }

  @Test void demoBlocksRealRegistrationAndRequiresCsrf() throws Exception {
    Client guest = new Client();
    assertEquals(403, guest.call("POST", "/api/auth/demo", Map.of("name", "Ejemplo"), false).status);
    var registration = guest.call("POST", "/api/auth/register", Map.of("email", "unused@example.invalid", "password", "A-long-test-password!", "name", "Prueba", "terms", true));
    assertEquals(400, registration.status);
    assertEquals("DEMO_MODE", registration.body.path("code").asText());
    assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM accounts WHERE email='unused@example.invalid'", Integer.class));
    assertEquals(400, guest.call("POST", "/api/auth/forgot", Map.of("email", "unused@example.invalid")).status);
    assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM mail_outbox", Integer.class));
  }

  @Test void productionAndDemoCannotBeCombined() {
    var env = new MockEnvironment();
    env.setActiveProfiles("prod", "demo");
    assertTrue(assertThrows(IllegalStateException.class, () -> new Settings(env).validate()).getMessage().contains("incompatibles"));
  }
}
