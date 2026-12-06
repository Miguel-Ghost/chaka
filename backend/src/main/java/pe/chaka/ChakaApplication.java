package pe.chaka;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication(
    exclude =
        org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration
            .class)
@EnableScheduling
@org.springframework.session.jdbc.config.annotation.web.http.EnableJdbcHttpSession(
    maxInactiveIntervalInSeconds = 43200,
    cleanupCron = "0 */10 * * * *")
public class ChakaApplication {
  public static void main(String[] args) {
    SpringApplication.run(ChakaApplication.class, args);
  }
}
