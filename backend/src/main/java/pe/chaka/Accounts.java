package pe.chaka;

import jakarta.annotation.PostConstruct;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.Instant;
import java.util.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class Accounts {
  public record Account(String id, String email, String name, String role, boolean verified) {}

  private final JdbcTemplate db;
  private final PasswordEncoder encoder;
  private final Settings settings;
  private final WorkspaceService workspaces;
  private final FindByIndexNameSessionRepository<?> sessions;
  private final org.springframework.transaction.support.TransactionTemplate transactions;
  private final SecureRandom random = new SecureRandom();
  private String dummy;

  public Accounts(
      JdbcTemplate db,
      PasswordEncoder encoder,
      Settings settings,
      WorkspaceService workspaces,
      FindByIndexNameSessionRepository<?> sessions,
      org.springframework.transaction.support.TransactionTemplate transactions) {
    this.db = db;
    this.encoder = encoder;
    this.settings = settings;
    this.workspaces = workspaces;
    this.sessions = sessions;
    this.transactions = transactions;
  }

  @PostConstruct
  void initialize() {
    dummy = encoder.encode(UUID.randomUUID().toString());
    transactions.executeWithoutResult(
        status -> {
          if (settings.production()) db.execute("SELECT pg_advisory_xact_lock(723321)");
          if (!settings.get("bootstrap-email").isBlank()) {
            String email = email(settings.get("bootstrap-email"));
            if (db.queryForObject(
                    "SELECT COUNT(*) FROM accounts WHERE email=?", Integer.class, email)
                == 0) {
              String id = UUID.randomUUID().toString();
              db.update(
                  "INSERT INTO"
                      + " accounts(id,email,password_hash,display_name,role,verified,created_at,terms_version)"
                      + " VALUES(?,?,?,?,?,TRUE,?,?)",
                  id,
                  email,
                  encoder.encode(settings.get("bootstrap-password")),
                  "Equipo Chaka",
                  "ADMIN",
                  now(),
                  "2026-12-06");
              workspaces.create(id, "Equipo Chaka");
              audit(id, "ADMIN_BOOTSTRAPPED", id);
            } else if (!db.queryForObject(
                    "SELECT role FROM accounts WHERE email=?", String.class, email)
                .equals("ADMIN"))
              throw new IllegalStateException(
                  "El correo inicial ya pertenece a una cuenta sin permisos de administración. Usa"
                      + " otro correo inicial.");
          }
          if (settings.production()
              && db.queryForObject(
                      "SELECT COUNT(*) FROM accounts WHERE role='ADMIN'", Integer.class)
                  == 0)
            throw new IllegalStateException(
                "Configura BOOTSTRAP_ADMIN_EMAIL y BOOTSTRAP_ADMIN_PASSWORD para el primer"
                    + " inicio.");
        });
  }

  public synchronized Account createDemo(String name) {
    if (!settings.demo()) throw new ApiException(404, "NOT_FOUND", "Ruta no disponible.");
    String alias = name == null || name.isBlank() ? "Invitado" : name.strip();
    if (alias.length() > 50) throw ApiException.bad("Usa un alias de hasta 50 caracteres.");
    return transactions.execute(status -> {
      if (db.queryForObject("SELECT COUNT(*) FROM accounts", Integer.class) >= 100)
        throw new ApiException(503, "DEMO_FULL", "La demo alcanzó su capacidad temporal. Vuelve después del próximo reinicio.");
      String id = UUID.randomUUID().toString();
      db.update("INSERT INTO accounts(id,email,password_hash,display_name,role,verified,created_at,terms_version) VALUES(?,?,?,?,?,TRUE,?,?)",
          id, id + "@demo.chaka.invalid", encoder.encode(UUID.randomUUID().toString()), alias, "STUDENT", now(), "demo");
      workspaces.create(id, alias);
      audit(id, "DEMO_GUEST_CREATED", id);
      return find(id);
    });
  }

  public Account find(String id) {
    return db
        .query(
            "SELECT id,email,display_name,role,verified FROM accounts WHERE id=?",
            (r, n) ->
                new Account(
                    r.getString(1),
                    r.getString(2),
                    r.getString(3),
                    r.getString(4),
                    r.getBoolean(5)),
            id)
        .stream()
        .findFirst()
        .orElseThrow(
            () ->
                new ApiException(
                    401, "UNAUTHENTICATED", "Tu sesión terminó. Inicia sesión nuevamente."));
  }

  @Transactional
  public Account register(String rawEmail, String password, String name, boolean terms) {
    validatePassword(password);
    if (!terms)
      throw ApiException.bad(
          "Acepta las condiciones y la política de privacidad para crear tu cuenta.");
    String email = email(rawEmail), id = UUID.randomUUID().toString();
    name = name.strip();
    if (name.isEmpty() || name.length() > 50)
      throw ApiException.bad("Escribe un nombre o alias de hasta 50 caracteres.");
    if (db.queryForObject("SELECT COUNT(*) FROM accounts WHERE email=?", Integer.class, email) > 0)
      throw new ApiException(
          409,
          "ACCOUNT_EXISTS",
          "Ya existe una cuenta con ese correo. Inicia sesión o recupera tu acceso.");
    db.update(
        "INSERT INTO"
            + " accounts(id,email,password_hash,display_name,role,verified,created_at,terms_version)"
            + " VALUES(?,?,?,?,?,FALSE,?,?)",
        id,
        email,
        encoder.encode(password),
        name,
        "STUDENT",
        now(),
        "2026-12-06");
    workspaces.create(id, name);
    issue(id, email, "verify");
    audit(id, "ACCOUNT_CREATED", id);
    return find(id);
  }

  public Account login(String rawEmail, String password) {
    var rows =
        db.queryForList(
            "SELECT id,password_hash,locked_until FROM accounts WHERE email=?", email(rawEmail));
    var row = rows.isEmpty() ? null : rows.get(0);
    boolean match =
        encoder.matches(password, row == null ? dummy : row.get("password_hash").toString());
    if (row == null || !match || ((Number) row.get("locked_until")).longValue() > now()) {
      if (row != null)
        db.update(
            "UPDATE accounts SET failed_attempts=failed_attempts+1,locked_until=CASE WHEN"
                + " failed_attempts+1>=10 THEN ? ELSE locked_until END WHERE id=?",
            now() + 900000,
            row.get("id"));
      throw new ApiException(
          401,
          "INVALID_CREDENTIALS",
          "Correo o contraseña incorrectos. Si lo intentaste varias veces, espera 15 minutos o"
              + " recupera tu acceso.");
    }
    String id = row.get("id").toString();
    db.update("UPDATE accounts SET failed_attempts=0,locked_until=0 WHERE id=?", id);
    audit(id, "LOGIN", id);
    return find(id);
  }

  @Transactional
  public void requestReset(String rawEmail) {
    var rows = db.queryForList("SELECT id,email FROM accounts WHERE email=?", email(rawEmail));
    if (!rows.isEmpty())
      issue(rows.get(0).get("id").toString(), rows.get(0).get("email").toString(), "reset");
  }

  @Transactional
  public void resend(String id) {
    Account a = find(id);
    if (!a.verified()) issue(id, a.email(), "verify");
  }

  private void issue(String id, String email, String kind) {
    Long last =
        db.queryForObject(
            "SELECT MAX(created_at) FROM mail_outbox WHERE user_id=? AND subject=?",
            Long.class,
            id,
            kind.equals("verify") ? "Verifica tu correo en Chaka" : "Recupera tu acceso a Chaka");
    if (last != null && now() - last < 60000) return;
    byte[] bytes = new byte[32];
    random.nextBytes(bytes);
    String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    db.update("DELETE FROM account_tokens WHERE user_id=? AND kind=?", id, kind);
    db.update(
        "INSERT INTO account_tokens(token_hash,user_id,kind,expires_at) VALUES(?,?,?,?)",
        hash(token),
        id,
        kind,
        now() + (kind.equals("verify") ? 86400000 : 3600000));
    String title =
        kind.equals("verify") ? "Verifica tu correo en Chaka" : "Recupera tu acceso a Chaka";
    String route = kind.equals("verify") ? "verificar" : "restablecer";
    String message =
        "Hola.\n\n"
            + (kind.equals("verify")
                ? "Confirma tu correo para enviar entregables y recibir una revisión."
                : "Elige una nueva contraseña para tu cuenta.")
            + "\n\n"
            + settings.origin()
            + "/#/"
            + route
            + "?token="
            + token
            + "\n\nEste enlace es personal y de un solo uso. Caduca en "
            + (kind.equals("verify") ? "24 horas" : "60 minutos")
            + ". Si no solicitaste esta acción, puedes ignorar este correo.\n\nEquipo Chaka";
    db.update(
        "INSERT INTO mail_outbox(id,user_id,recipient,subject,body,next_attempt,created_at)"
            + " VALUES(?,?,?,?,?,?,?)",
        UUID.randomUUID().toString(),
        id,
        email,
        title,
        message,
        now(),
        now());
  }

  @Transactional
  public void verify(String token) {
    var t = consume(token, "verify");
    String id = t.get("user_id").toString();
    db.update("UPDATE accounts SET verified=TRUE WHERE id=?", id);
    audit(id, "EMAIL_VERIFIED", id);
  }

  @Transactional
  public void reset(String token, String password) {
    validatePassword(password);
    var t = consume(token, "reset");
    String id = t.get("user_id").toString();
    db.update(
        "UPDATE accounts SET password_hash=?,failed_attempts=0,locked_until=0 WHERE id=?",
        encoder.encode(password),
        id);
    invalidate(id);
    audit(id, "PASSWORD_RESET", id);
  }

  private Map<String, Object> consume(String token, String kind) {
    if (token == null || !token.matches("[a-zA-Z0-9_-]{40,60}"))
      throw ApiException.bad("El enlace no es válido o caducó. Solicita uno nuevo.");
    var rows =
        db.queryForList(
            "SELECT * FROM account_tokens WHERE token_hash=? AND kind=? AND expires_at>? FOR"
                + " UPDATE",
            hash(token),
            kind,
            now());
    if (rows.isEmpty())
      throw ApiException.bad("El enlace no es válido o caducó. Solicita uno nuevo.");
    db.update("DELETE FROM account_tokens WHERE token_hash=?", hash(token));
    return rows.get(0);
  }

  @Transactional
  public void changePassword(String id, String current, String next) {
    validatePassword(next);
    String stored =
        db.queryForObject("SELECT password_hash FROM accounts WHERE id=?", String.class, id);
    if (!encoder.matches(current, stored))
      throw new ApiException(400, "INVALID_PASSWORD", "La contraseña actual no coincide.");
    db.update("UPDATE accounts SET password_hash=? WHERE id=?", encoder.encode(next), id);
    invalidate(id);
    audit(id, "PASSWORD_CHANGED", id);
  }

  public void invalidate(String id) {
    sessions.findByPrincipalName(id).keySet().forEach(sessions::deleteById);
  }

  public void requireVerified(String id) {
    if (!find(id).verified())
      throw new ApiException(
          403,
          "EMAIL_UNVERIFIED",
          "Primero verifica tu correo. Puedes reenviar el enlace desde Ajustes.");
  }

  @Transactional
  public void delete(String id, String password) {
    String stored =
        db.queryForObject("SELECT password_hash FROM accounts WHERE id=?", String.class, id);
    if (!encoder.matches(password, stored))
      throw new ApiException(400, "INVALID_PASSWORD", "La contraseña no coincide.");
    var admins =
        db.queryForList("SELECT id FROM accounts WHERE role='ADMIN' ORDER BY id FOR UPDATE");
    if (find(id).role().equals("ADMIN") && admins.size() <= 1)
      throw new ApiException(
          409,
          "LAST_ADMIN",
          "Antes de eliminar esta cuenta, asigna otra cuenta de administración.");
    invalidate(id);
    db.update("DELETE FROM accounts WHERE id=?", id);
    audit(null, "ACCOUNT_DELETED", null);
  }

  @Transactional
  public void changeRole(String actor, String id, String role) {
    var admins =
        db.queryForList("SELECT id FROM accounts WHERE role='ADMIN' ORDER BY id FOR UPDATE");
    if (!find(actor).role().equals("ADMIN"))
      throw new ApiException(403, "FORBIDDEN", "Tu cuenta ya no tiene permisos de administración.");
    if (actor.equals(id)) throw ApiException.bad("No puedes cambiar tu propio rol.");
    if (!List.of("STUDENT", "REVIEWER", "ADMIN").contains(role))
      throw ApiException.bad("Rol inválido.");
    if (find(id).role().equals("ADMIN") && !role.equals("ADMIN") && admins.size() <= 1)
      throw new ApiException(409, "LAST_ADMIN", "Debe conservarse una cuenta de administración.");
    db.update("UPDATE accounts SET role=? WHERE id=?", role, id);
    invalidate(id);
    audit(actor, "ROLE_CHANGED_" + role, id);
  }

  public void audit(String actor, String event, String target) {
    db.update(
        "INSERT INTO audit_events(id,actor_id,event,target_id,created_at) VALUES(?,?,?,?,?)",
        UUID.randomUUID().toString(),
        actor,
        event,
        target,
        now());
  }

  static long now() {
    return Instant.now().toEpochMilli();
  }

  static String email(String s) {
    String value = s.strip().toLowerCase(Locale.ROOT);
    if (value.length() > 254 || !value.matches("[^\\s@]+@[^\\s@]+\\.[^\\s@]+"))
      throw ApiException.bad("Escribe un correo válido.");
    return value;
  }

  static void validatePassword(String password) {
    if (password == null || password.length() < 12 || password.length() > 128)
      throw ApiException.bad("Usa una contraseña de 12 a 128 caracteres.");
  }

  public static String hash(String value) {
    return hash(value.getBytes(StandardCharsets.UTF_8));
  }

  public static String hash(byte[] value) {
    try {
      return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}
