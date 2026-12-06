package pe.chaka;

import com.fasterxml.jackson.databind.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
public class AppController {
  private final WorkspaceService work;
  private final Accounts accounts;
  private final Settings settings;
  private final ObjectMapper json;
  private final JdbcTemplate db;

  public AppController(
      WorkspaceService work,
      Accounts accounts,
      Settings settings,
      ObjectMapper json,
      JdbcTemplate db) {
    this.work = work;
    this.accounts = accounts;
    this.settings = settings;
    this.json = json;
    this.db = db;
  }

  @GetMapping("/health")
  public Map<String, String> health() {
    db.queryForObject("SELECT 1", Integer.class);
    return Map.of("status", "ok", "service", "Chaka Spring Boot", "version", "3.0.0");
  }

  @GetMapping("/config")
  public Map<String, Object> config() {
    return Map.of(
        "version",
        "3.0.0",
        "demo",
        settings.demo(),
        "billingEnabled",
        settings.get("billing-mode").equals("mercadopago"),
        "aiEnabled",
        settings.get("ai-mode").equals("openai"),
        "localMailbox",
        !settings.production() && settings.get("mail-mode").equals("local"),
        "supportEmail",
        settings.get("support-email"),
        "termsVersion",
        "2026-12-06");
  }

  @GetMapping("/catalog")
  public JsonNode catalog() throws Exception {
    try (var input = new ClassPathResource("catalog.json").getInputStream()) {
      return json.readTree(input);
    }
  }

  @GetMapping("/state")
  public Object state(Authentication a) {
    accounts.find(a.getName());
    return work.state(a.getName());
  }

  @PostMapping("/sync")
  public Object sync(Authentication a, @RequestBody JsonNode body) {
    accounts.find(a.getName());
    if (!body.path("ownerId").asText().equals(a.getName()))
      throw new ApiException(
          409,
          "ACCOUNT_CHANGED",
          "La sesión pertenece a otra cuenta. Inicia sesión con la cuenta que creó estos cambios.");
    return work.sync(a.getName(), body);
  }

  @GetMapping("/submissions/{id}/file")
  public ResponseEntity<byte[]> file(Authentication a, @PathVariable String id) {
    return download(work.file(a.getName(), id, false));
  }

  static ResponseEntity<byte[]> download(Map<String, Object> f) {
    return ResponseEntity.ok()
        .header(
            HttpHeaders.CONTENT_DISPOSITION,
            ContentDisposition.attachment()
                .filename(f.get("file_name").toString(), StandardCharsets.UTF_8)
                .build()
                .toString())
        .contentType(MediaType.parseMediaType(f.get("mime").toString()))
        .cacheControl(CacheControl.noStore())
        .body((byte[]) f.get("file_data"));
  }

  record DeleteInput(@NotBlank @Size(max = 128) String password) {}

  @DeleteMapping("/account")
  public Object delete(
      Authentication a,
      @Valid @RequestBody DeleteInput r,
      jakarta.servlet.http.HttpServletRequest request) {
    accounts.delete(a.getName(), r.password);
    var session = request.getSession(false);
    if (session != null) session.invalidate();
    org.springframework.security.core.context.SecurityContextHolder.clearContext();
    return Map.of("deleted", true);
  }

  @GetMapping("/account/export")
  public Object export(Authentication a) {
    return Map.of(
        "account",
        accounts.find(a.getName()),
        "state",
        work.state(a.getName()),
        "orders",
        db.queryForList(
            "SELECT id,plan,amount,currency,status,created_at,paid_at,expires_at FROM"
                + " billing_orders WHERE user_id=? ORDER BY created_at DESC",
            a.getName()));
  }

  @GetMapping("/reviews")
  public Object reviews(@RequestParam(defaultValue = "0") int page) {
    return work.reviews(Math.min(10000, Math.max(0, page)));
  }

  record ReviewInput(
      @NotBlank @Size(max = 60) String submissionId,
      @NotBlank @Size(min = 8, max = 600) String strength,
      @NotBlank @Size(min = 8, max = 600) String improvement) {}

  @PostMapping("/reviews")
  public Object review(Authentication a, @Valid @RequestBody ReviewInput r) {
    work.review(a.getName(), r.submissionId, r.strength, r.improvement);
    return Map.of("saved", true);
  }

  @GetMapping("/reviews/{id}/file")
  public ResponseEntity<byte[]> reviewFile(Authentication a, @PathVariable String id) {
    return download(work.file(a.getName(), id, true));
  }

  @GetMapping("/admin/users")
  public Object users(
      @RequestParam(defaultValue = "0") int page,
      @RequestParam(defaultValue = "") String q,
      @RequestParam(defaultValue = "ALL") String role) {
    if (q.length() > 100 || !List.of("ALL", "STUDENT", "REVIEWER", "ADMIN").contains(role))
      throw ApiException.bad("Filtro de usuarios no válido.");
    String pattern =
        q.strip().toLowerCase(Locale.ROOT).replace("!", "!!").replace("%", "!%").replace("_", "!_")
            + "%";
    return db.queryForList(
        "SELECT id,email,display_name AS name,role,verified,created_at FROM accounts WHERE"
            + " (LOWER(email) LIKE ? ESCAPE '!' OR LOWER(display_name) LIKE ? ESCAPE '!') AND"
            + " (?='ALL' OR role=?) ORDER BY created_at DESC,id LIMIT 30 OFFSET ?",
        pattern,
        pattern,
        role,
        role,
        Math.min(10000, Math.max(0, page)) * 30);
  }

  record RoleInput(@NotBlank String role) {}

  @PostMapping("/admin/users/{id}/role")
  public Object role(Authentication a, @PathVariable String id, @Valid @RequestBody RoleInput r) {
    accounts.changeRole(a.getName(), id, r.role);
    return Map.of("ok", true);
  }

  @GetMapping("/admin/operations")
  public Object operations() {
    return Map.of(
        "users",
        db.queryForObject("SELECT COUNT(*) FROM accounts", Long.class),
        "pendingReviews",
        db.queryForObject("SELECT COUNT(*) FROM submissions WHERE reviewed_at IS NULL", Long.class),
        "pendingMail",
        db.queryForObject(
            "SELECT COUNT(*) FROM mail_outbox WHERE sent_at IS NULL AND attempts<6", Long.class),
        "failedMail",
        db.queryForObject(
            "SELECT COUNT(*) FROM mail_outbox WHERE sent_at IS NULL AND attempts>=6", Long.class),
        "events",
        db.queryForList(
            "SELECT event,target_id,created_at FROM audit_events ORDER BY created_at DESC LIMIT"
                + " 30"));
  }
}
