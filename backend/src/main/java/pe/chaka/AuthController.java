package pe.chaka;

import jakarta.servlet.http.*;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.*;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
  private final Accounts accounts;
  private final SecurityContextRepository contexts;
  private final Settings settings;

  public AuthController(Accounts accounts, SecurityContextRepository contexts, Settings settings) {
    this.accounts = accounts;
    this.contexts = contexts;
    this.settings = settings;
  }

  record Registration(
      @Email @NotBlank @Size(max = 254) String email,
      @NotBlank @Size(min = 12, max = 128) String password,
      @NotBlank @Size(max = 50) String name,
      boolean terms) {}

  record Credentials(
      @Email @NotBlank @Size(max = 254) String email, @NotBlank @Size(max = 128) String password) {}

  record EmailInput(@Email @NotBlank @Size(max = 254) String email) {}

  record TokenInput(@NotBlank @Size(max = 100) String token) {}

  record ResetInput(
      @NotBlank @Size(max = 100) String token, @Size(min = 12, max = 128) String password) {}

  record PasswordInput(
      @NotBlank @Size(max = 128) String currentPassword,
      @NotBlank @Size(min = 12, max = 128) String newPassword) {}

  @GetMapping("/csrf")
  public Map<String, String> csrf(CsrfToken token) {
    return Map.of("token", token.getToken(), "headerName", token.getHeaderName());
  }

  @GetMapping("/me")
  public ResponseEntity<?> me(Authentication a) {
    if (a == null)
      return ResponseEntity.status(401)
          .body(Map.of("error", "Inicia sesión para continuar.", "code", "UNAUTHENTICATED"));
    return ResponseEntity.ok(accounts.find(a.getName()));
  }

  @PostMapping("/register")
  public ResponseEntity<?> register(
      @Valid @RequestBody Registration r, HttpServletRequest req, HttpServletResponse res) {
    realAccountsOnly();
    var account = accounts.register(r.email, r.password, r.name, r.terms);
    signIn(account, req, res);
    return ResponseEntity.status(201).body(account);
  }

  @PostMapping("/login")
  public Accounts.Account login(
      @Valid @RequestBody Credentials r, HttpServletRequest req, HttpServletResponse res) {
    realAccountsOnly();
    var a = accounts.login(r.email, r.password);
    signIn(a, req, res);
    return a;
  }

  void signIn(Accounts.Account a, HttpServletRequest req, HttpServletResponse res) {
    req.getSession(true);
    req.changeSessionId();
    var context = SecurityContextHolder.createEmptyContext();
    context.setAuthentication(
        UsernamePasswordAuthenticationToken.authenticated(
            a.id(), null, List.of(new SimpleGrantedAuthority("ROLE_" + a.role()))));
    SecurityContextHolder.setContext(context);
    contexts.saveContext(context, req, res);
  }

  @PostMapping("/logout")
  public Map<String, Boolean> logout(HttpServletRequest req) {
    var session = req.getSession(false);
    if (session != null) session.invalidate();
    SecurityContextHolder.clearContext();
    return Map.of("ok", true);
  }

  @PostMapping("/forgot")
  public Map<String, String> forgot(@Valid @RequestBody EmailInput r) {
    realAccountsOnly();
    accounts.requestReset(r.email);
    return Map.of(
        "message",
        "Si existe una cuenta con ese correo, recibirás un enlace para recuperar el acceso.");
  }

  @PostMapping("/verify")
  public Map<String, Boolean> verify(@Valid @RequestBody TokenInput r) {
    realAccountsOnly();
    accounts.verify(r.token);
    return Map.of("ok", true);
  }

  @PostMapping("/reset")
  public Map<String, Boolean> reset(@Valid @RequestBody ResetInput r, HttpServletRequest request) {
    realAccountsOnly();
    accounts.reset(r.token, r.password);
    clearCurrent(request);
    return Map.of("ok", true);
  }

  @PostMapping("/resend")
  public Map<String, String> resend(Authentication a) {
    realAccountsOnly();
    if (a == null) throw new ApiException(401, "UNAUTHENTICATED", "Inicia sesión para continuar.");
    accounts.resend(a.getName());
    return Map.of(
        "message",
        "Si tu correo aún no está verificado, enviaremos un enlace. Espera un minuto antes de"
            + " solicitar otro.");
  }

  @PostMapping("/password")
  public Map<String, Boolean> password(
      Authentication a, @Valid @RequestBody PasswordInput r, HttpServletRequest request) {
    realAccountsOnly();
    if (a == null) throw new ApiException(401, "UNAUTHENTICATED", "Inicia sesión para continuar.");
    accounts.changePassword(a.getName(), r.currentPassword, r.newPassword);
    clearCurrent(request);
    return Map.of("ok", true);
  }

  private void realAccountsOnly() {
    if (settings.demo())
      throw new ApiException(400, "DEMO_MODE", "Esta demostración utiliza acceso de invitado, sin correo ni contraseña.");
  }

  private void clearCurrent(HttpServletRequest request) {
    var session = request.getSession(false);
    if (session != null) session.invalidate();
    SecurityContextHolder.clearContext();
  }
}
