package pe.chaka;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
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

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = {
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
    final HttpClient http =
        HttpClient.newBuilder()
            .cookieHandler(new CookieManager(null, CookiePolicy.ACCEPT_ALL))
            .build();
    String id;

    Response call(String method, String path, Object body, boolean csrf) throws Exception {
      var request =
          HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + path))
              .timeout(Duration.ofSeconds(30));
      if (csrf && !method.equals("GET"))
        request.header(
            "X-CSRF-TOKEN", call("GET", "/api/auth/csrf", null, false).body.path("token").asText());
      if (body != null) request.header("Content-Type", "application/json");
      request.method(
          method,
          body == null
              ? HttpRequest.BodyPublishers.noBody()
              : HttpRequest.BodyPublishers.ofByteArray(json.writeValueAsBytes(body)));
      var response = http.send(request.build(), HttpResponse.BodyHandlers.ofByteArray());
      return new Response(response.statusCode(), json.readTree(response.body()));
    }

    Response call(String method, String path, Object body) throws Exception {
      return call(method, path, body, true);
    }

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

  @Test
  void guestSessionUsesSyntheticIdentityAndNoEmail() throws Exception {
    Client guest = new Client().enter();
    assertEquals(guest.id, guest.call("GET", "/api/auth/me", null).body.path("id").asText());
    assertEquals(guest.id, guest.call("POST", "/api/auth/demo", Map.of()).body.path("id").asText());
    var config = guest.call("GET", "/api/config", null).body;
    assertTrue(config.path("demo").asBoolean());
    assertFalse(config.path("billingEnabled").asBoolean());
    assertFalse(config.path("aiEnabled").asBoolean());
    assertFalse(config.path("localMailbox").asBoolean());
    assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM mail_outbox", Integer.class));
    assertEquals(
        0,
        db.queryForObject("SELECT COUNT(*) FROM accounts WHERE role <> 'STUDENT'", Integer.class));
    assertEquals(403, guest.call("GET", "/api/admin/team", null).status);
    assertEquals(200, guest.call("POST", "/api/auth/logout", Map.of()).status);
    assertEquals(401, guest.call("GET", "/api/state", null).status);
  }

  @Test
  void guestUploadsAndOnlyReviewsOwnExample() throws Exception {
    Client owner = new Client().enter(), other = new Client().enter();
    String fileId = UUID.randomUUID().toString();
    var action =
        Map.of(
            "id",
            UUID.randomUUID().toString(),
            "type",
            "submission",
            "payload",
            Map.of(
                "id",
                fileId,
                "name",
                "ejemplo.png",
                "mime",
                "image/png",
                "fileData",
                "iVBORw0KGgoAAAAB"));
    assertEquals(
        200,
        owner.call("POST", "/api/sync", Map.of("ownerId", owner.id, "actions", List.of(action)))
            .status);
    assertEquals(
        404, other.call("POST", "/api/demo/review", Map.of("submissionId", fileId)).status);
    assertEquals(404, other.call("GET", "/api/submissions/" + fileId + "/file", null).status);
    assertEquals(
        200, owner.call("POST", "/api/demo/review", Map.of("submissionId", fileId)).status);
    var review =
        owner.call("GET", "/api/state", null).body.path("submissions").get(0).path("review");
    assertTrue(review.path("strength").asText().contains("Ejemplo de demostración"));
    assertTrue(review.path("improvement").asText().contains("no una evaluación"));
    assertEquals(403, owner.call("GET", "/api/reviews", null).status);
  }

  @Test
  void demoBlocksRealRegistrationAndRequiresCsrf() throws Exception {
    Client guest = new Client();
    assertEquals(
        403, guest.call("POST", "/api/auth/demo", Map.of("name", "Ejemplo"), false).status);
    var registration =
        guest.call(
            "POST",
            "/api/auth/register",
            Map.of(
                "email",
                "unused@example.invalid",
                "password",
                "A-long-test-password!",
                "name",
                "Prueba",
                "terms",
                true));
    assertEquals(400, registration.status);
    assertEquals("DEMO_MODE", registration.body.path("code").asText());
    assertEquals(
        0,
        db.queryForObject(
            "SELECT COUNT(*) FROM accounts WHERE email='unused@example.invalid'", Integer.class));
    assertEquals(
        400,
        guest.call("POST", "/api/auth/forgot", Map.of("email", "unused@example.invalid")).status);
    assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM mail_outbox", Integer.class));
  }

  @Test
  void productionAndDemoCannotBeCombined() {
    var env = new MockEnvironment();
    env.setActiveProfiles("prod", "demo");
    assertTrue(
        assertThrows(IllegalStateException.class, () -> new Settings(env).validate())
            .getMessage()
            .contains("incompatibles"));
  }

  ObjectNode studyInput(String id) {
    return json.createObjectNode()
        .put("id", id)
        .put("topic", "Java para mi primer proyecto")
        .put("goal", "Crear un gestor de tareas")
        .put("trackId", "java")
        .put("level", "beginner")
        .put("minutes", 15)
        .put("daysPerWeek", 3)
        .put("weeks", 2)
        .put("catalogVersion", 1);
  }

  Response study(Client client, String type, Object payload) throws Exception {
    return client.call(
        "POST",
        "/api/sync",
        Map.of(
            "ownerId",
            client.id,
            "actions",
            List.of(Map.of("id", UUID.randomUUID().toString(), "type", type, "payload", payload))));
  }

  @Test
  void learningAcceptsSpecificCatalogAndRequiresConcreteFallbackTopics() throws Exception {
    Client owner = new Client().enter();
    assertEquals(200, study(owner, "studyCreate", studyInput(UUID.randomUUID().toString()).put("topic", "POO").put("trackId", "oop")).status);
    assertEquals(200, study(owner, "studyCreate", studyInput(UUID.randomUUID().toString()).put("topic", "SQL").put("trackId", "sql")).status);
    var custom = studyInput(UUID.randomUUID().toString()).put("topic", "Mi tema").put("trackId", "general");
    assertEquals(400, study(owner, "studyCreate", custom).status);
    custom.putArray("customTopics").add("Fundamentos").add("Proyecto propio");
    assertEquals(200, study(owner, "studyCreate", custom).status);
  }

  @Test
  void learningRoutesPersistAndKeepAccountsIsolated() throws Exception {
    Client owner = new Client().enter(), other = new Client().enter();
    String id = UUID.randomUUID().toString();
    ObjectNode input = studyInput(id);
    input.putArray("completed").add(5); // Client cannot pre-populate progress during creation.
    assertEquals(200, study(owner, "studyCreate", input).status);
    var plan = owner.call("GET", "/api/state", null).body.path("learningPlans").get(0);
    assertTrue(plan.path("completed").isEmpty());
    assertEquals("java", plan.path("trackId").asText());
    var payload = Map.of("planId", id, "session", 0, "done", true, "note", "Creé una clase Tarea.");
    String actionId = UUID.randomUUID().toString();
    var body =
        Map.of(
            "ownerId",
            owner.id,
            "actions",
            List.of(Map.of("id", actionId, "type", "studySession", "payload", payload)));
    assertEquals(200, owner.call("POST", "/api/sync", body).status);
    assertEquals(200, owner.call("POST", "/api/sync", body).status);
    assertEquals(200, study(owner, "studyCreate", input).status);
    plan = owner.call("GET", "/api/state", null).body.path("learningPlans").get(0);
    assertEquals(1, plan.path("completed").size());
    assertEquals("Creé una clase Tarea.", plan.path("notes").path("0").asText());
    assertEquals(400, study(other, "studySession", payload).status);
    assertEquals(400, study(other, "studySelect", Map.of("planId", id)).status);
    assertEquals(409, other.call("POST", "/api/sync", body).status);
    assertEquals(
        200,
        study(
                owner,
                "studySession",
                Map.of("planId", id, "session", 0, "done", false, "note", "Repasaré colecciones."))
            .status);
    assertTrue(
        owner
            .call("GET", "/api/state", null)
            .body
            .path("learningPlans")
            .get(0)
            .path("completed")
            .isEmpty());
  }

  @Test
  void learningValidatesScheduleAndCapsStoredPlans() throws Exception {
    Client owner = new Client().enter();
    String id = UUID.randomUUID().toString();
    assertEquals(400, study(owner, "studyCreate", studyInput(id).put("minutes", 5)).status);
    assertEquals(
        400, study(owner, "studyCreate", studyInput(id).put("trackId", "untrusted-course")).status);
    assertEquals(400, study(owner, "studyCreate", studyInput(id).put("catalogVersion", 99)).status);
    assertEquals(200, study(owner, "studyCreate", studyInput(id)).status);
    assertEquals(
        400, study(owner, "studySession", Map.of("planId", id, "session", 6, "done", true)).status);
    assertEquals(
        400,
        study(
                owner,
                "studySession",
                Map.of("planId", id, "session", 0, "done", true, "note", "a".repeat(601)))
            .status);
    for (int i = 0; i < 4; i++)
      assertEquals(
          200, study(owner, "studyCreate", studyInput(UUID.randomUUID().toString())).status);
    assertEquals(400, study(owner, "studyCreate", studyInput(UUID.randomUUID().toString())).status);
    var state = owner.call("GET", "/api/state", null).body;
    assertEquals(5, state.path("learningPlans").size());
    assertTrue(state.path("learningPlans").get(0).path("completed").isEmpty());
  }
}
