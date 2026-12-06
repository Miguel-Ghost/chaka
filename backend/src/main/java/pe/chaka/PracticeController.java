package pe.chaka;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/practice")
public class PracticeController {
  private final Settings settings;
  private final Accounts accounts;
  private final JdbcTemplate db;
  private final ObjectMapper json;
  private final AiGateway ai;
  private final TransactionTemplate tx;

  public PracticeController(
      Settings settings,
      Accounts accounts,
      JdbcTemplate db,
      ObjectMapper json,
      AiGateway ai,
      TransactionTemplate tx) {
    this.settings = settings;
    this.accounts = accounts;
    this.db = db;
    this.json = json;
    this.ai = ai;
    this.tx = tx;
  }

  record Input(
      @NotBlank @Size(min = 5, max = 1500) String text,
      @NotBlank @Size(max = 30) String posture,
      boolean aiConsent) {}

  @PostMapping
  public Object reply(Authentication a, @Valid @RequestBody Input input) {
    if (!List.of("apoyador", "negociador", "resistente").contains(input.posture))
      throw ApiException.bad("Elige una postura de práctica.");
    ObjectNode guided = guided(json, input.text, input.posture);
    if (guided.path("pause").asBoolean()) return guided;
    if (!settings.get("ai-mode").equals("openai") || !input.aiConsent) return guided;
    accounts.requireVerified(a.getName());
    tx.executeWithoutResult(
        status -> {
          db.queryForList("SELECT user_id FROM workspaces WHERE user_id=? FOR UPDATE", a.getName());
          String day = LocalDate.now(ZoneOffset.UTC).toString();
          var rows =
              db.queryForList(
                  "SELECT used FROM practice_usage WHERE user_id=? AND day_key=?",
                  a.getName(),
                  day);
          int used = rows.isEmpty() ? 0 : ((Number) rows.get(0).get("used")).intValue();
          if (used >= 6)
            throw new ApiException(
                429,
                "AI_QUOTA",
                "Llegaste a las seis respuestas con IA de hoy. Puedes seguir con la práctica"
                    + " guiada.");
          if (rows.isEmpty())
            db.update(
                "INSERT INTO practice_usage(user_id,day_key,used) VALUES(?,?,1)", a.getName(), day);
          else
            db.update(
                "UPDATE practice_usage SET used=used+1 WHERE user_id=? AND day_key=?",
                a.getName(),
                day);
        });
    try {
      return ai.respond(input.text, input.posture);
    } catch (ApiException e) {
      guided.put("fallback", true);
      return guided;
    }
  }

  static ObjectNode guided(ObjectMapper json, String text, String posture) {
    String t = text.toLowerCase(Locale.ROOT);
    ObjectNode r = json.createObjectNode();
    if (t.contains("suicid") || t.contains("hacerme daño") || t.contains("no quiero vivir"))
      return r.put("pause", true)
          .put(
              "reply",
              "Podemos detener la práctica. Busca compañía y habla con una persona de confianza o"
                  + " con bienestar de tu universidad.")
          .put("strength", "")
          .put("improvement", "");
    String reply =
        switch (posture) {
          case "apoyador" ->
              "Quiero comprender esta exploración. ¿Qué descubriste al hacer la primera prueba y"
                  + " cómo te gustaría que te acompañe?";
          case "resistente" ->
              "Me preocupa que una decisión apresurada te cueste. ¿Qué prueba pequeña has hecho y"
                  + " qué necesitas comprobar antes de decidir?";
          default ->
              t.contains("trabaj")
                  ? "Entiendo que quieres conservar tu trabajo. ¿En qué momento harás la prueba y"
                      + " cómo notarás si la carga es sostenible?"
                  : t.contains("dinero") || t.contains("pagar")
                      ? "Hablemos de un primer paso que puedas asumir. ¿Qué presupuesto y plazo"
                          + " máximo quieres fijar antes de comprometer más dinero?"
                      : "Podemos hablar de una prueba pequeña. ¿Cuánto tiempo le dedicarás y qué"
                          + " evidencia te ayudará a elegir el siguiente paso?";
        };
    return r.put("pause", false)
        .put("guided", true)
        .put("reply", reply)
        .put(
            "strength",
            t.contains("quiero") || t.contains("me interesa")
                ? "Expresaste un interés propio en primera persona."
                : "Abriste la conversación con una frase propia.")
        .put(
            "improvement",
            t.contains("semana") || t.contains("días")
                ? "Añade qué evidencia revisarás al terminar ese plazo."
                : "Propón un plazo pequeño y un próximo paso concreto.");
  }
}
