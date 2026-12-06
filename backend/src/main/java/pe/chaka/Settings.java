package pe.chaka;

import jakarta.annotation.PostConstruct;
import java.net.URI;
import java.util.Arrays;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

@Component
public class Settings {
  private final Environment env;

  public Settings(Environment env) {
    this.env = env;
  }

  public String get(String key) {
    return env.getProperty("chaka." + key, "");
  }

  public boolean production() {
    return Arrays.asList(env.getActiveProfiles()).contains("prod");
  }

  public boolean demo() {
    return Arrays.asList(env.getActiveProfiles()).contains("demo");
  }

  public String origin() {
    return get("origin").replaceAll("/+$", "");
  }

  @PostConstruct
  void validate() {
    require(!(demo() && production()), "Los perfiles demo y prod son incompatibles.");
    if (demo()) {
      require(get("mail-mode").equals("disabled"), "La demo no envía correo.");
      require(get("billing-mode").equals("disabled"), "La demo no permite cobros.");
      require(get("ai-mode").equals("guided"), "La demo usa práctica guiada.");
      require(get("bootstrap-email").isBlank(), "La demo no crea administradores públicos.");
    }
    URI origin = URI.create(origin());
    if (origin.getHost() == null
        || origin.getUserInfo() != null
        || origin.getQuery() != null
        || origin.getFragment() != null
        || (!origin.getPath().isEmpty() && !origin.getPath().equals("/")))
      throw new IllegalStateException("PUBLIC_ORIGIN debe ser un origen sin ruta.");
    if (production()) {
      require(
          get("rate-limit-store").equals("redis"),
          "Producción requiere RATE_LIMIT_STORE=redis para límites compartidos.");
      require(
          env.getProperty("spring.data.redis.password", "").length() >= 24,
          "REDIS_PASSWORD debe tener al menos 24 caracteres.");
      require("https".equals(origin.getScheme()), "PUBLIC_ORIGIN debe usar HTTPS en producción.");
      require(
          env.getProperty("spring.datasource.url", "").startsWith("jdbc:postgresql:"),
          "Producción requiere PostgreSQL.");
      require(
          env.getProperty("spring.datasource.password", "").length() >= 24,
          "DATABASE_PASSWORD debe tener al menos 24 caracteres.");
      require(
          get("mail-mode").equals("smtp")
              && !env.getProperty("spring.mail.host", "").equals("localhost"),
          "Configura MAIL_MODE=smtp y SMTP_HOST.");
      require(
          !env.getProperty("spring.mail.username", "").isBlank()
              && !env.getProperty("spring.mail.password", "").isBlank(),
          "Configura SMTP_USERNAME y SMTP_PASSWORD.");
      require(
          !get("support-email").isBlank() && !get("mail-from").contains("localhost"),
          "Configura SUPPORT_EMAIL y MAIL_FROM.");
    }
    require(
        java.util.List.of("local", "redis")
            .contains(env.getProperty("chaka.rate-limit-store", "local")),
        "RATE_LIMIT_STORE no válido.");
    require(
        java.util.List.of("disabled", "mercadopago").contains(get("billing-mode")),
        "BILLING_MODE no válido.");
    if (get("billing-mode").equals("mercadopago")) {
      require(
          !get("mp-token").isBlank()
              && get("mp-secret").length() >= 24
              && origin().startsWith("https://"),
          "Configura credenciales de Mercado Pago y origen HTTPS.");
      if (production())
        require(get("mp-live").equals("true"), "Producción comercial requiere MP_LIVE=true.");
    }
    require(java.util.List.of("guided", "openai").contains(get("ai-mode")), "AI_MODE no válido.");
    if (get("ai-mode").equals("openai"))
      require(
          !get("ai-key").isBlank() && !get("ai-model").isBlank(),
          "Configura AI_API_KEY y AI_MODEL.");
    if (!get("bootstrap-email").isBlank())
      require(
          get("bootstrap-password").length() >= 16,
          "BOOTSTRAP_ADMIN_PASSWORD debe tener al menos 16 caracteres.");
  }

  static void require(boolean condition, String message) {
    if (!condition) throw new IllegalStateException(message);
  }
}
