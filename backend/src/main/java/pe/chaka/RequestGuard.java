package pe.chaka;

import com.github.benmanes.caffeine.cache.*;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.time.Duration;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 60)
public class RequestGuard extends OncePerRequestFilter {
  private final SharedRateLimit shared;

  public RequestGuard(SharedRateLimit shared) {
    this.shared = shared;
  }

  private final Cache<String, AtomicInteger> limits =
      Caffeine.newBuilder().maximumSize(30000).expireAfterWrite(Duration.ofMinutes(1)).build();

  @Override
  protected void doFilterInternal(
      HttpServletRequest req, HttpServletResponse res, FilterChain chain)
      throws ServletException, IOException {
    String id = UUID.randomUUID().toString();
    MDC.put("requestId", id);
    res.setHeader("X-Request-Id", id);
    try {
      String path = req.getRequestURI();
      if (path.startsWith("/api/") && !path.equals("/api/health")) {
        res.setHeader("Cache-Control", "no-store");
        if (req.getContentLengthLong() > 2_500_000) {
          fail(res, 413, "El archivo o la solicitud supera el límite.");
          return;
        }
        boolean auth =
            path.startsWith("/api/auth/") && !path.endsWith("/me") && !path.endsWith("/csrf");
        String identity = "ip:" + req.getRemoteAddr();
        if (!auth) {
          var session = req.getSession(false);
          Object context = session == null ? null : session.getAttribute("SPRING_SECURITY_CONTEXT");
          if (context instanceof org.springframework.security.core.context.SecurityContext security
              && security.getAuthentication() != null
              && security.getAuthentication().isAuthenticated())
            identity = "user:" + security.getAuthentication().getName();
        }
        String bucket = identity + ":" + (auth ? "auth" : "api");
        boolean allowed;
        try {
          allowed =
              shared.distributed()
                  ? shared.allow(bucket, auth ? 20 : 240)
                  : limits.get(bucket, k -> new AtomicInteger()).incrementAndGet()
                      <= (auth ? 20 : 240);
        } catch (Exception e) {
          res.setHeader("Retry-After", "5");
          fail(res, 503, "El servicio está recuperando su conexión. Intenta en unos segundos.");
          return;
        }
        if (!allowed) {
          res.setHeader("Retry-After", "60");
          fail(res, 429, "Demasiadas solicitudes. Espera un minuto.");
          return;
        }
      }
      HttpServletRequest guarded = req;
      if (path.startsWith("/api/"))
        guarded =
            new HttpServletRequestWrapper(req) {
              private ServletInputStream input;

              @Override
              public ServletInputStream getInputStream() throws IOException {
                if (input == null) {
                  ServletInputStream source = super.getInputStream();
                  input =
                      new ServletInputStream() {
                        long read;

                        private void count(int n) {
                          if (n > 0 && (read += n) > 2_500_000)
                            throw new ApiException(
                                413, "FILE_TOO_LARGE", "La solicitud supera el límite permitido.");
                        }

                        @Override
                        public int read() throws IOException {
                          int value = source.read();
                          if (value != -1) count(1);
                          return value;
                        }

                        @Override
                        public int read(byte[] b, int off, int len) throws IOException {
                          int n = source.read(b, off, len);
                          count(n);
                          return n;
                        }

                        @Override
                        public boolean isFinished() {
                          return source.isFinished();
                        }

                        @Override
                        public boolean isReady() {
                          return source.isReady();
                        }

                        @Override
                        public void setReadListener(ReadListener listener) {
                          source.setReadListener(listener);
                        }
                      };
                }
                return input;
              }

              @Override
              public java.io.BufferedReader getReader() throws IOException {
                return new java.io.BufferedReader(
                    new java.io.InputStreamReader(
                        getInputStream(), java.nio.charset.StandardCharsets.UTF_8));
              }
            };
      chain.doFilter(guarded, res);
    } finally {
      MDC.remove("requestId");
    }
  }

  private void fail(HttpServletResponse res, int status, String text) throws IOException {
    res.setStatus(status);
    res.setContentType("application/json;charset=UTF-8");
    res.getWriter().write("{\"error\":\"" + text + "\",\"code\":\"REQUEST_LIMIT\"}");
  }
}
