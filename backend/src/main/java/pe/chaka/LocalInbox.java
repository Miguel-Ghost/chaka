package pe.chaka;

import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

/** Development-only mailbox: loopback, or an explicitly enabled private Docker bridge. */
@RestController
@Profile({"local", "test"})
@RequestMapping("/api/dev")
public class LocalInbox {
  private final JdbcTemplate db;
  private final Settings settings;

  public LocalInbox(JdbcTemplate db, Settings settings) {
    this.db = db;
    this.settings = settings;
  }

  @GetMapping("/mail")
  public Object mail(jakarta.servlet.http.HttpServletRequest request) throws Exception {
    if (settings.production() || !settings.get("mail-mode").equals("local"))
      throw new ApiException(404, "NOT_FOUND", "Recurso no disponible.");
    var address = java.net.InetAddress.getByName(request.getRemoteAddr());
    boolean localOrigin =
        java.util.List.of("localhost", "127.0.0.1", "[::1]", "::1")
            .contains(java.net.URI.create(settings.origin()).getHost());
    boolean privateBridge =
        settings.get("local-mailbox-private").equals("true")
            && localOrigin
            && address.isSiteLocalAddress();
    if (!(address.isLoopbackAddress() || privateBridge))
      throw new ApiException(404, "NOT_FOUND", "Recurso no disponible.");
    return db.queryForList(
        "SELECT id,recipient,subject,body,created_at FROM mail_outbox ORDER BY created_at DESC"
            + " LIMIT 30");
  }
}
