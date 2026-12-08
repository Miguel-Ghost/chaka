package pe.chaka;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.util.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

/** Validates study preferences and per-account progress inside the workspace transaction. */
@Component
public class LearningPlans {
  private final ObjectMapper json;
  private final Set<String> tracks = new HashSet<>();

  public LearningPlans(ObjectMapper json) throws Exception {
    this.json = json;
    try (var input = new ClassPathResource("study-catalog.json").getInputStream()) {
      for (JsonNode track : json.readTree(input).path("tracks"))
        tracks.add(track.path("id").asText());
    }
  }

  void apply(ObjectNode state, String type, JsonNode input) {
    ArrayNode plans = state.withArray("/learningPlans");
    String id = WorkspaceService.text(input, type.equals("studyCreate") ? "id" : "planId", 80, "");
    ObjectNode found = null;
    for (JsonNode plan : plans) if (plan.path("id").asText().equals(id)) found = (ObjectNode) plan;
    if (type.equals("studyCreate")) {
      if (found == null) {
        if (plans.size() >= 5)
          throw ApiException.bad("Ya tienes cinco rutas guardadas. Continúa una de ellas.");
        plans.add(create(input));
      }
      state.put("activeLearningPlan", id);
      return;
    }
    if (found == null) throw ApiException.bad("No encontramos esa ruta de estudio.");
    if (type.equals("studySelect")) {
      state.put("activeLearningPlan", id);
      return;
    }
    int session = WorkspaceService.integer(input, "session", -1);
    int total = found.path("weeks").asInt() * found.path("daysPerWeek").asInt();
    if (session < 0 || session >= total || !input.path("done").isBoolean())
      throw ApiException.bad("Revisa la sesión de tu ruta.");
    String note = WorkspaceService.text(input, "note", 600, "");
    TreeSet<Integer> completed = new TreeSet<>();
    for (JsonNode value : found.path("completed")) completed.add(value.asInt());
    completed.remove(session);
    if (input.path("done").booleanValue()) completed.add(session);
    ArrayNode saved = json.createArrayNode();
    completed.forEach(saved::add);
    found.set("completed", saved);
    found.withObject("/notes").put(String.valueOf(session), note);
  }

  private ObjectNode create(JsonNode input) {
    String id = WorkspaceService.text(input, "id", 80, "");
    String topic = WorkspaceService.text(input, "topic", 120, "");
    String goal = WorkspaceService.text(input, "goal", 240, "");
    String track = WorkspaceService.text(input, "trackId", 30, "");
    String level =
        WorkspaceService.choice(
            input, "level", List.of("beginner", "basics", "practiced"), "beginner");
    int minutes = WorkspaceService.integer(input, "minutes", 15);
    int days = WorkspaceService.integer(input, "daysPerWeek", 3);
    int weeks = WorkspaceService.integer(input, "weeks", 4);
    if (!id.matches("[a-zA-Z0-9_-]{8,80}")
        || topic.length() < 3
        || !tracks.contains(track)
        || !List.of(15, 30, 60).contains(minutes)
        || !List.of(3, 5, 7).contains(days)
        || !List.of(2, 4, 8).contains(weeks)
        || WorkspaceService.integer(input, "catalogVersion", 1) != 1)
      throw ApiException.bad("Revisa el tema y el tiempo de tu ruta.");
    JsonNode custom = input.path("customTopics");
    if (!custom.isMissingNode() && (!custom.isArray() || custom.size() > 6))
      throw ApiException.bad("Añade hasta seis subtemas.");
    ArrayNode topics = json.createArrayNode();
    for (JsonNode value : custom) {
      if (!value.isTextual()
          || value.asText().strip().isEmpty()
          || value.asText().strip().length() > 70)
        throw ApiException.bad("Cada subtema debe tener de uno a 70 caracteres.");
      topics.add(value.asText().strip());
    }
    if (track.equals("general") && topics.size() < 2)
      throw ApiException.bad("Añade entre dos y seis subtemas para concretar tu ruta.");
    ObjectNode plan =
        json.createObjectNode()
            .put("id", id)
            .put("topic", topic)
            .put("goal", goal)
            .put("trackId", track)
            .put("level", level)
            .put("minutes", minutes)
            .put("daysPerWeek", days)
            .put("weeks", weeks)
            .put("catalogVersion", 1);
    plan.set("customTopics", topics);
    plan.set("completed", json.createArrayNode());
    plan.set("notes", json.createObjectNode());
    return plan;
  }
}
