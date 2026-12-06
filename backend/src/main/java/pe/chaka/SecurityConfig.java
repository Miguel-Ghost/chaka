package pe.chaka;

import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.password.*;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.*;
import org.springframework.security.web.csrf.*;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {
  @Bean
  PasswordEncoder passwords() {
    return new Pbkdf2PasswordEncoder(
        "", 16, 600000, Pbkdf2PasswordEncoder.SecretKeyFactoryAlgorithm.PBKDF2WithHmacSHA256);
  }

  @Bean
  SecurityContextRepository contexts() {
    return new HttpSessionSecurityContextRepository();
  }

  @Bean
  SecurityFilterChain security(HttpSecurity http, SecurityContextRepository contexts)
      throws Exception {
    http.securityContext(c -> c.securityContextRepository(contexts));
    http.csrf(c -> c.ignoringRequestMatchers("/api/billing/webhook"));
    http.authorizeHttpRequests(
        a ->
            a.requestMatchers(
                    "/api/auth/**",
                    "/api/config",
                    "/api/health",
                    "/api/catalog",
                    "/api/dev/**",
                    "/api/billing/webhook",
                    "/actuator/health/**",
                    "/error")
                .permitAll()
                .requestMatchers("/api/admin/**", "/actuator/metrics/**")
                .hasRole("ADMIN")
                .requestMatchers("/api/reviews/**")
                .hasAnyRole("REVIEWER", "ADMIN")
                .requestMatchers("/api/**")
                .authenticated()
                .requestMatchers(HttpMethod.GET, "/**")
                .permitAll()
                .anyRequest()
                .denyAll());
    http.exceptionHandling(
        e ->
            e.authenticationEntryPoint(
                    (req, res, ex) -> {
                      res.setStatus(401);
                      res.setContentType("application/json;charset=UTF-8");
                      res.getWriter()
                          .write(
                              "{\"error\":\"Inicia sesión para"
                                  + " continuar.\",\"code\":\"UNAUTHENTICATED\"}");
                    })
                .accessDeniedHandler(
                    (req, res, ex) -> {
                      res.setStatus(403);
                      res.setContentType("application/json;charset=UTF-8");
                      res.getWriter()
                          .write(
                              "{\"error\":\"Sesión o permiso no válido. Actualiza la"
                                  + " página.\",\"code\":\"FORBIDDEN\"}");
                    }));
    http.headers(
        h ->
            h.contentSecurityPolicy(
                    c ->
                        c.policyDirectives(
                            "default-src 'self'; script-src 'self'; style-src 'self'"
                                + " 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self'"
                                + " blob:; connect-src 'self'; object-src 'none'; base-uri 'self';"
                                + " frame-ancestors 'none'; form-action 'self'"))
                .referrerPolicy(r -> r.policy(ReferrerPolicy.SAME_ORIGIN))
                .permissionsPolicy(p -> p.policy("camera=(), geolocation=(), microphone=(self)")));
    http.requestCache(c -> c.disable())
        .formLogin(c -> c.disable())
        .httpBasic(c -> c.disable())
        .logout(c -> c.disable());
    return http.build();
  }
}
