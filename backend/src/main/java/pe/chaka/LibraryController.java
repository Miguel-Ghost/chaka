package pe.chaka;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/library")
public class LibraryController {
  private final JsonNode courses;
  private final WorkspaceService work;
  private final Accounts accounts;
  private final ObjectMapper json;

  public LibraryController(ObjectMapper json, WorkspaceService work, Accounts accounts)
      throws Exception {
    this.json = json;
    this.work = work;
    this.accounts = accounts;
    try (var file = new ClassPathResource("library.json").getInputStream()) {
      courses = json.readTree(file).path("courses");
    }
  }

  @GetMapping
  public Object list(Authentication a) {
    boolean access = available(a.getName());
    ArrayNode result = json.createArrayNode();
    for (var c : courses)
      result.add(
          json.createObjectNode()
              .put("id", c.path("id").asText())
              .put("title", c.path("title").asText())
              .put("description", c.path("description").asText())
              .put("available", access));
    return result;
  }

  @GetMapping("/{id}")
  public Object course(Authentication a, @PathVariable String id) {
    if (!available(a.getName()))
      throw new ApiException(
          403, "SUBSCRIPTION_REQUIRED", "Necesitas un pase activo para acceder al laboratorio.");
    for (var c : courses) if (c.path("id").asText().equals(id)) return c;
    throw new ApiException(404, "NOT_FOUND", "Proyecto no encontrado.");
  }

  private boolean available(String id) {
    return work.hasAccess(id) || accounts.find(id).role().equals("ADMIN");
  }
}
