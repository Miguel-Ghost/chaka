package pe.chaka;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class WorkspaceService {
  private final JdbcTemplate db;
  private final ObjectMapper json;
  private final LearningPlans learning;

  public WorkspaceService(JdbcTemplate db, ObjectMapper json, LearningPlans learning) {
    this.db = db;
    this.json = json;
    this.learning = learning;
  }

  public void create(String id, String name) {
    ObjectNode s = initial(name);
    db.update(
        "INSERT INTO workspaces(user_id,state_json,revision,updated_at) VALUES(?,?,0,?)",
        id,
        write(s),
        Accounts.now());
  }

  ObjectNode initial(String name) {
    ObjectNode s =
        parse(
            "{\"profile\":{},\"energy\":\"medium\",\"minutes\":15,\"paused\":false,\"completed\":[],\"notes\":{},\"submissions\":[],\"practiceCount\":0,\"decision\":null,\"subscription\":null,\"checkins\":[],\"labProgress\":{},\"design\":{\"name\":\"Café"
                + " de la esquina\",\"tagline\":\"Un buen momento, cerca de"
                + " ti\",\"palette\":\"bosque\",\"symbol\":\"coffee\"}}");
    s.withObject("/profile").put("name", name).put("shift", "rotativo");
    return s;
  }

  public ObjectNode state(String id) {
    var rows =
        db.queryForList(
            "SELECT state_json,revision,updated_at FROM workspaces WHERE user_id=?", id);
    if (rows.isEmpty()) throw new ApiException(401, "UNAUTHENTICATED", "Inicia sesión nuevamente.");
    return decorate(id, rows.get(0));
  }

  private ObjectNode decorate(String id, Map<String, Object> row) {
    ObjectNode s = parse(row.get("state_json").toString());
    s.put("ownerId", id);
    s.put("revision", ((Number) row.get("revision")).longValue());
    s.put(
        "updatedAt", Instant.ofEpochMilli(((Number) row.get("updated_at")).longValue()).toString());
    ArrayNode submissions = json.createArrayNode();
    for (var r :
        db.queryForList(
            "SELECT id,file_name,mime,size_bytes,created_at,strength,improvement,reviewed_at FROM"
                + " submissions WHERE user_id=? ORDER BY created_at",
            id)) submissions.add(submission(r));
    s.set("submissions", submissions);
    var orders =
        db.queryForList(
            "SELECT plan,expires_at,paused_at FROM billing_orders WHERE user_id=? AND"
                + " status='approved' AND (expires_at>? OR paused_at IS NOT NULL) ORDER BY"
                + " expires_at DESC LIMIT 1",
            id,
            Accounts.now());
    if (orders.isEmpty()) s.putNull("subscription");
    else {
      s.set(
          "subscription",
          json.valueToTree(
              Map.of(
                  "plan",
                  orders.get(0).get("plan"),
                  "demo",
                  false,
                  "expiresAt",
                  orders.get(0).get("expires_at"),
                  "paused",
                  orders.get(0).get("paused_at") != null)));
    }
    return s;
  }

  ObjectNode submission(Map<String, Object> r) {
    ObjectNode s = json.createObjectNode();
    s.put("id", r.get("id").toString());
    s.put("name", r.get("file_name").toString());
    s.put("mime", r.get("mime").toString());
    s.put("size", ((Number) r.get("size_bytes")).intValue());
    s.put("createdAt", Instant.ofEpochMilli(((Number) r.get("created_at")).longValue()).toString());
    if (r.get("reviewed_at") == null) s.putNull("review");
    else
      s.set(
          "review",
          json.valueToTree(
              Map.of(
                  "strength",
                  r.get("strength"),
                  "improvement",
                  r.get("improvement"),
                  "reviewedAt",
                  r.get("reviewed_at"))));
    return s;
  }

  @Transactional
  public ObjectNode sync(String id, JsonNode body) {
    JsonNode actions = body.get("actions");
    if (actions == null || !actions.isArray() || actions.isEmpty() || actions.size() > 20)
      throw ApiException.bad("Envía entre uno y veinte cambios.");
    var rows =
        db.queryForList(
            "SELECT state_json,revision,updated_at FROM workspaces WHERE user_id=? FOR UPDATE", id);
    if (rows.isEmpty()) throw new ApiException(401, "UNAUTHENTICATED", "Inicia sesión nuevamente.");
    var row = rows.get(0);
    ObjectNode s = parse(row.get("state_json").toString());
    ArrayNode accepted = json.createArrayNode();
    boolean changed = false;
    for (JsonNode a : actions) {
      if (!a.isObject()) throw ApiException.bad("Cambio inválido.");
      String actionId = text(a, "id", 80, "");
      if (!actionId.matches("[a-zA-Z0-9_-]{8,80}"))
        throw ApiException.bad("Identificador de cambio inválido.");
      String digest = Accounts.hash(write(a));
      var previous =
          db.queryForList(
              "SELECT body_hash FROM processed_actions WHERE user_id=? AND action_id=?",
              id,
              actionId);
      if (previous.isEmpty()) {
        apply(id, s, a);
        db.update(
            "INSERT INTO processed_actions(user_id,action_id,body_hash,created_at) VALUES(?,?,?,?)",
            id,
            actionId,
            digest,
            Accounts.now());
        changed = true;
      } else if (!previous.get(0).get("body_hash").equals(digest))
        throw new ApiException(
            409, "ACTION_CONFLICT", "Un cambio repetido tiene contenido diferente.");
      accepted.add(actionId);
    }
    if (changed)
      db.update(
          "UPDATE workspaces SET state_json=?,revision=revision+1,updated_at=? WHERE user_id=?",
          write(s),
          Accounts.now(),
          id);
    ObjectNode result = json.createObjectNode();
    result.set("state", state(id));
    result.set("accepted", accepted);
    return result;
  }

  private void apply(String id, ObjectNode s, JsonNode a) {
    JsonNode p = a.path("payload");
    if (!p.isObject() && !p.isMissingNode()) throw ApiException.bad("Datos del cambio inválidos.");
    String type = text(a, "type", 30, "");
    switch (type) {
      case "profile" -> {
        String name = text(p, "name", 50, "");
        if (name.isBlank()) throw ApiException.bad("Escribe un nombre o alias.");
        ObjectNode profile = s.withObject("/profile");
        profile
            .put("name", name)
            .put(
                "shift",
                choice(p, "shift", List.of("mañana", "tarde", "noche", "rotativo"), "rotativo"));
        db.update("UPDATE accounts SET display_name=? WHERE id=?", name, id);
      }
      case "energy" -> {
        String energy = choice(p, "energy", List.of("high", "medium", "low"), "low");
        int minutes = integer(p, "minutes", 15);
        if (!List.of(5, 15, 30).contains(minutes)) throw ApiException.bad("Tiempo no válido.");
        s.put("energy", energy).put("minutes", minutes);
        ArrayNode checkins = s.withArray("/checkins");
        checkins.add(
            json.createObjectNode().put("energy", energy).put("date", Instant.now().toString()));
        while (checkins.size() > 100) checkins.remove(0);
      }
      case "pause" -> {
        if (!p.path("paused").isBoolean()) throw ApiException.bad("Estado de pausa inválido.");
        boolean paused = p.get("paused").booleanValue();
        s.put("paused", paused);
        if (paused)
          db.update(
              "UPDATE billing_orders SET paused_at=? WHERE user_id=? AND status='approved' AND"
                  + " expires_at>? AND paused_at IS NULL",
              Accounts.now(),
              id,
              Accounts.now());
        else
          db.update(
              "UPDATE billing_orders SET expires_at=expires_at+(?-paused_at),paused_at=NULL WHERE"
                  + " user_id=? AND paused_at IS NOT NULL",
              Accounts.now(),
              id);
      }
      case "complete" -> {
        int day = integer(p, "day", 0);
        ArrayNode completed = s.withArray("/completed");
        if (day < 1 || day > 7 || day > completed.size() + 1)
          throw ApiException.bad("Completa primero el día anterior.");
        boolean exists = false;
        for (var d : completed) if (d.intValue() == day) exists = true;
        if (!exists) completed.add(day);
        s.withObject("/notes").put(String.valueOf(day), text(p, "note", 1200, ""));
      }
      case "design" -> {
        ObjectNode d = s.withObject("/design");
        d.put("name", text(p, "name", 60, "Mi negocio"))
            .put("tagline", text(p, "tagline", 100, ""))
            .put(
                "palette",
                choice(p, "palette", List.of("bosque", "cafe", "oceano", "tierra"), "bosque"))
            .put("symbol", choice(p, "symbol", List.of("coffee", "leaf", "sun"), "coffee"));
      }
      case "practice" -> s.put("practiceCount", s.path("practiceCount").asInt() + 1);
      case "studyCreate", "studySession", "studySelect" -> learning.apply(s, type, p);
      case "submission" -> upload(id, p);
      case "decision" -> {
        if (s.withArray("/completed").size() < 7)
          throw ApiException.bad("Termina el reto antes de registrar tu decisión.");
        s.put(
            "decision",
            choice(p, "decision", List.of("seguir", "profundizar", "descartar"), "seguir"));
      }
      case "labComplete" -> {
        if (s.path("paused").asBoolean())
          throw ApiException.bad(
              "Retoma tu prueba antes de completar una actividad del laboratorio.");
        if (!hasAccess(id))
          throw new ApiException(
              403, "SUBSCRIPTION_REQUIRED", "Activa un pase para acceder al laboratorio.");
        String course = choice(p, "course", List.of("marca", "publicacion", "portafolio"), "marca");
        int day = integer(p, "day", 0);
        ObjectNode progress = s.withObject("/labProgress");
        ArrayNode done =
            progress.has(course) ? (ArrayNode) progress.get(course) : json.createArrayNode();
        if (day < 1 || day > 7 || day > done.size() + 1)
          throw ApiException.bad("Completa primero la actividad anterior.");
        boolean has = false;
        for (var value : done) if (value.intValue() == day) has = true;
        if (!has) done.add(day);
        progress.set(course, done);
      }
      case "subscribe" ->
          throw new ApiException(
              400,
              "PAYMENT_REQUIRED",
              "Los planes solo se activan después de confirmar el pago con el proveedor.");
      default -> throw ApiException.bad("Cambio no reconocido.");
    }
  }

  private void upload(String id, JsonNode p) {
    Boolean verified =
        db.queryForObject("SELECT verified FROM accounts WHERE id=?", Boolean.class, id);
    if (!Boolean.TRUE.equals(verified))
      throw new ApiException(
          403, "EMAIL_UNVERIFIED", "Verifica tu correo antes de enviar una propuesta.");
    if (db.queryForObject("SELECT COUNT(*) FROM submissions WHERE user_id=?", Integer.class, id)
        >= 15) throw ApiException.bad("Has alcanzado el límite de quince entregables.");
    String
        mime =
            choice(p, "mime", List.of("image/png", "image/jpeg", "application/pdf"), "image/png"),
        fileId = text(p, "id", 60, "");
    if (!fileId.matches("[a-zA-Z0-9_-]{8,60}")) throw ApiException.bad("Entregable inválido.");
    byte[] bytes;
    try {
      bytes = Base64.getDecoder().decode(text(p, "fileData", 1_400_000, ""));
    } catch (IllegalArgumentException e) {
      throw ApiException.bad("Archivo inválido.");
    }
    if (bytes.length == 0 || bytes.length > 1_000_000)
      throw new ApiException(413, "FILE_TOO_LARGE", "El archivo debe pesar menos de 1 MB.");
    boolean valid =
        mime.equals("image/png")
            ? starts(bytes, new byte[] {(byte) 137, 80, 78, 71, 13, 10, 26, 10})
            : mime.equals("image/jpeg")
                ? starts(bytes, new byte[] {(byte) 255, (byte) 216, (byte) 255})
                : starts(bytes, new byte[] {37, 80, 68, 70, 45});
    if (!valid) throw ApiException.bad("El contenido del archivo no coincide con PNG, JPG o PDF.");
    String name = text(p, "name", 100, "propuesta").replaceAll("[\\p{Cntrl}\\\\/]", "_");
    String extension =
        mime.equals("application/pdf") ? ".pdf" : mime.equals("image/jpeg") ? ".jpg" : ".png";
    if (!name.toLowerCase(Locale.ROOT).endsWith(extension))
      name = name.substring(0, Math.min(name.length(), 95)) + extension;
    db.update(
        "INSERT INTO submissions(id,user_id,file_name,mime,size_bytes,file_data,sha256,created_at)"
            + " VALUES(?,?,?,?,?,?,?,?)",
        fileId,
        id,
        name,
        mime,
        bytes.length,
        bytes,
        Accounts.hash(bytes),
        Accounts.now());
  }

  private boolean starts(byte[] a, byte[] b) {
    if (a.length < b.length) return false;
    for (int i = 0; i < b.length; i++) if (a[i] != b[i]) return false;
    return true;
  }

  public boolean hasAccess(String id) {
    return db.queryForObject(
            "SELECT COUNT(*) FROM billing_orders WHERE user_id=? AND status='approved' AND"
                + " (expires_at>? OR paused_at IS NOT NULL)",
            Integer.class,
            id,
            Accounts.now())
        > 0;
  }

  public Map<String, Object> file(String id, String fileId, boolean reviewer) {
    var list =
        reviewer
            ? db.queryForList("SELECT file_name,mime,file_data FROM submissions WHERE id=?", fileId)
            : db.queryForList(
                "SELECT file_name,mime,file_data FROM submissions WHERE id=? AND user_id=?",
                fileId,
                id);
    if (list.isEmpty()) throw new ApiException(404, "NOT_FOUND", "No encontramos ese entregable.");
    return list.get(0);
  }

  public List<Map<String, Object>> reviews(int page) {
    return db.queryForList(
        "SELECT s.id,s.user_id AS \"userId\",s.file_name AS \"fileName\",s.mime,s.size_bytes AS"
            + " size,a.display_name AS \"ownerName\",s.created_at AS"
            + " \"createdAt\",s.strength,s.improvement,s.reviewed_at AS \"reviewedAt\" FROM"
            + " submissions s JOIN accounts a ON a.id=s.user_id ORDER BY CASE WHEN s.reviewed_at IS"
            + " NULL THEN 0 ELSE 1 END,s.created_at DESC LIMIT 30 OFFSET ?",
        Math.max(0, page) * 30);
  }

  @Transactional
  public void review(String actor, String fileId, String strength, String improvement) {
    if (strength.strip().length() < 8
        || improvement.strip().length() < 8
        || strength.length() > 600
        || improvement.length() > 600)
      throw ApiException.bad("Escribe una fortaleza y una mejora concretas de 8 a 600 caracteres.");
    var owners = db.queryForList("SELECT user_id FROM submissions WHERE id=?", fileId);
    if (owners.isEmpty()) throw new ApiException(404, "NOT_FOUND", "Entregable no encontrado.");
    String owner = owners.get(0).get("user_id").toString();
    db.queryForList("SELECT user_id FROM workspaces WHERE user_id=? FOR UPDATE", owner);
    if (db.update(
            "UPDATE submissions SET reviewer_id=?,strength=?,improvement=?,reviewed_at=? WHERE"
                + " id=?",
            actor,
            strength.strip(),
            improvement.strip(),
            Accounts.now(),
            fileId)
        == 0) throw new ApiException(404, "NOT_FOUND", "Entregable no encontrado.");
    db.update(
        "UPDATE workspaces SET revision=revision+1,updated_at=? WHERE user_id=?",
        Accounts.now(),
        owner);
    db.update(
        "INSERT INTO audit_events(id,actor_id,event,target_id,created_at) VALUES(?,?,?,?,?)",
        UUID.randomUUID().toString(),
        actor,
        "REVIEW_PUBLISHED",
        fileId,
        Accounts.now());
  }

  ObjectNode parse(String text) {
    try {
      return (ObjectNode) json.readTree(text);
    } catch (Exception e) {
      throw new IllegalStateException("Invalid saved state");
    }
  }

  String write(Object o) {
    try {
      return json.writeValueAsString(o);
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  static String text(JsonNode o, String key, int max, String fallback) {
    JsonNode n = o.get(key);
    if (n == null || n.isNull()) return fallback;
    if (!n.isTextual()) throw ApiException.bad("Campo inválido: " + key);
    String s = n.textValue().strip();
    if (s.length() > max) throw ApiException.bad("Campo demasiado largo: " + key);
    return s;
  }

  static String choice(JsonNode o, String key, List<String> allowed, String fallback) {
    String s = text(o, key, 40, fallback);
    if (!allowed.contains(s)) throw ApiException.bad("Opción no válida: " + key);
    return s;
  }

  static int integer(JsonNode o, String key, int fallback) {
    JsonNode n = o.get(key);
    if (n == null) return fallback;
    if (!n.isIntegralNumber() || !n.canConvertToInt())
      throw ApiException.bad("Número inválido: " + key);
    return n.intValue();
  }
}
