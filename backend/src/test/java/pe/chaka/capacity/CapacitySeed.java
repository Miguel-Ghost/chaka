package pe.chaka.capacity;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.file.*;
import java.nio.file.attribute.PosixFilePermissions;
import java.time.Duration;
import java.util.*;
import org.springframework.boot.*;
import org.springframework.context.annotation.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.session.*;
import pe.chaka.*;

/** Test-only entry point, absent from the production image and executable JAR. */
public class CapacitySeed {
  public static void main(String[] args) {
    if (!"true".equals(System.getenv("CHAKA_CAPACITY_SEED"))
        || !System.getenv()
            .getOrDefault("DATABASE_URL", "")
            .matches("jdbc:postgresql://[^/]+/chaka_load_[a-z0-9_]+")
        || System.getenv().getOrDefault("SPRING_PROFILES_ACTIVE", "").contains("prod"))
      throw new IllegalStateException(
          "Seeding solo permitido en una base exclusiva chaka_load_* y sin perfil prod.");
    try (var context =
        new SpringApplication(ChakaApplication.class, SeedConfiguration.class).run(args)) {}
  }

  @Configuration
  @Profile("capacity-fixture")
  public static class SeedConfiguration {
    @Bean
    @SuppressWarnings({"unchecked", "rawtypes"})
    CommandLineRunner seed(
        JdbcTemplate db,
        PasswordEncoder passwords,
        WorkspaceService work,
        SessionRepository repository,
        ObjectMapper json) {
      return args -> {
        if (db.queryForObject("SELECT COUNT(*) FROM accounts", Integer.class) != 1)
          throw new IllegalStateException(
              "Usa una base vacía con un único administrador de ensayo.");
        String hash = passwords.encode(UUID.randomUUID().toString());
        long now = System.currentTimeMillis();
        List<String> ids = new ArrayList<>();
        List<Object[]> accounts = new ArrayList<>(),
            spaces = new ArrayList<>(),
            files = new ArrayList<>();
        String state =
            json.writeValueAsString(
                Map.ofEntries(
                    Map.entry(
                        "profile", Map.of("name", "Participante de ensayo", "shift", "rotativo")),
                    Map.entry("energy", "medium"),
                    Map.entry("minutes", 15),
                    Map.entry("paused", false),
                    Map.entry("completed", List.of()),
                    Map.entry("notes", Map.of()),
                    Map.entry("submissions", List.of()),
                    Map.entry("practiceCount", 0),
                    Map.entry("checkins", List.of()),
                    Map.entry("labProgress", Map.of()),
                    Map.entry(
                        "design",
                        Map.of(
                            "name",
                            "Café de prueba",
                            "tagline",
                            "Una primera idea",
                            "palette",
                            "bosque",
                            "symbol",
                            "coffee"))));
        byte[] image;
        try (var input = CapacitySeed.class.getResourceAsStream("/static/icons/icon-192.png")) {
          image = input.readAllBytes();
        }
        for (int i = 0; i < 9999; i++) {
          String id = UUID.randomUUID().toString();
          ids.add(id);
          accounts.add(
              new Object[] {
                id,
                String.format("capacity-%05d@chaka.test", i),
                hash,
                "Participante de ensayo",
                "STUDENT",
                now + i,
                "2026-12-06"
              });
          spaces.add(new Object[] {id, state, now});
          if (i < 1000)
            files.add(
                new Object[] {
                  id,
                  id,
                  "propuesta.png",
                  "image/png",
                  image.length,
                  image,
                  Accounts.hash(image),
                  now
                });
        }
        db.batchUpdate(
            "INSERT INTO"
                + " accounts(id,email,password_hash,display_name,role,verified,created_at,terms_version)"
                + " VALUES(?,?,?,?,?,TRUE,?,?)",
            accounts);
        db.batchUpdate(
            "INSERT INTO workspaces(user_id,state_json,revision,updated_at) VALUES(?,?,0,?)",
            spaces);
        db.batchUpdate(
            "INSERT INTO"
                + " submissions(id,user_id,file_name,mime,size_bytes,file_data,sha256,created_at)"
                + " VALUES(?,?,?,?,?,?,?,?)",
            files);
        List<Map<String, String>> users = new ArrayList<>();
        for (int i = 0; i < 1000; i++) users.add(session(repository, ids.get(i), "STUDENT"));
        String admin =
            db.queryForObject("SELECT id FROM accounts WHERE role='ADMIN'", String.class);
        Path output = Path.of("/app/fixtures/accounts.json");
        Files.writeString(
            output,
            json.writeValueAsString(
                Map.of(
                    "registeredAccounts",
                    10000,
                    "users",
                    users,
                    "admin",
                    session(repository, admin, "ADMIN"))));
        Files.setPosixFilePermissions(output, PosixFilePermissions.fromString("rw-------"));
        System.out.println("CAPACITY_FIXTURE_READY accounts=10000 sessions=1000 privateFiles=1000");
      };
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private Map<String, String> session(SessionRepository repository, String id, String role) {
      Session session = repository.createSession();
      session.setMaxInactiveInterval(Duration.ofHours(4));
      var context = SecurityContextHolder.createEmptyContext();
      context.setAuthentication(
          UsernamePasswordAuthenticationToken.authenticated(
              id, null, List.of(new SimpleGrantedAuthority("ROLE_" + role))));
      session.setAttribute("SPRING_SECURITY_CONTEXT", context);
      repository.save(session);
      return Map.of(
          "id",
          id,
          "cookie",
          "SESSION="
              + Base64.getEncoder()
                  .encodeToString(
                      session.getId().getBytes(java.nio.charset.StandardCharsets.UTF_8)));
    }
  }
}
