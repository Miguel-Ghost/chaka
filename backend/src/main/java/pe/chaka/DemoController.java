package pe.chaka;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/** Guest access and clearly simulated feedback, available only in the isolated demo profile. */
@RestController
@Profile("demo")
public class DemoController {
  private final Accounts accounts;
  private final AuthController auth;
  private final WorkspaceService work;

  public DemoController(Accounts accounts, AuthController auth, WorkspaceService work) {
    this.accounts = accounts;
    this.auth = auth;
    this.work = work;
  }

  record Guest(@Size(max = 50) String name) {}
  record Review(@NotBlank @Size(max = 60) String submissionId) {}

  @PostMapping("/api/auth/demo")
  public Accounts.Account enter(@Valid @RequestBody Guest guest, HttpServletRequest req, HttpServletResponse res, Authentication existing) {
    if (existing != null) return accounts.find(existing.getName());
    var account = accounts.createDemo(guest.name());
    auth.signIn(account, req, res);
    return account;
  }

  @PostMapping("/api/demo/review")
  public Map<String, Boolean> review(Authentication actor, @Valid @RequestBody Review input) {
    // Ownership is mandatory; guests never receive curator or administrator permissions.
    work.file(actor.getName(), input.submissionId(), false);
    work.review(actor.getName(), input.submissionId(),
        "[Ejemplo de demostración] Ya existe una primera propuesta que puedes compartir y mejorar.",
        "[Ejemplo de demostración] Pide a alguien que identifique el mensaje principal y anota un ajuste. Esta devolución es un ejemplo fijo, no una evaluación de tu archivo.");
    return Map.of("ok", true, "simulated", true);
  }
}
