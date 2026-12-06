package pe.chaka;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

class SharedRateLimitTest {
  @Test
  void respectsSharedCounterAndFailsOnUnavailableStore() {
    var redis = mock(StringRedisTemplate.class);
    var rate =
        new SharedRateLimit(
            redis,
            new Settings(new MockEnvironment().withProperty("chaka.rate-limit-store", "redis")));
    when(redis.execute(
            any(org.springframework.data.redis.core.script.RedisScript.class),
            anyList(),
            any(Object[].class)))
        .thenReturn(1L, 21L, null);
    assertTrue(rate.allow("ip:test:auth", 20));
    assertFalse(rate.allow("ip:test:auth", 20));
    assertThrows(IllegalStateException.class, () -> rate.allow("ip:test:auth", 20));
  }

  @Test
  void differentAccountsOnSameNetworkHaveSeparateBudgets() throws Exception {
    var shared = mock(SharedRateLimit.class);
    var filter = new RequestGuard(shared);
    for (String owner : List.of("first-user", "second-user"))
      for (int n = 0; n < 200; n++) {
        var request = new MockHttpServletRequest("GET", "/api/state");
        request.setRemoteAddr("10.1.1.1");
        var security = SecurityContextHolder.createEmptyContext();
        security.setAuthentication(
            UsernamePasswordAuthenticationToken.authenticated(owner, null, List.of()));
        request.getSession().setAttribute("SPRING_SECURITY_CONTEXT", security);
        var response = new MockHttpServletResponse();
        filter.doFilter(request, response, (a, b) -> {});
        assertEquals(200, response.getStatus());
      }
  }

  @Test
  void redisFailureReturnsServiceUnavailableInsteadOfBypassingLimit() throws Exception {
    var shared = mock(SharedRateLimit.class);
    when(shared.distributed()).thenReturn(true);
    when(shared.allow(anyString(), anyInt())).thenThrow(new IllegalStateException());
    var response = new MockHttpServletResponse();
    new RequestGuard(shared)
        .doFilter(
            new MockHttpServletRequest("GET", "/api/state"),
            response,
            (a, b) -> fail("No debe ejecutar la API"));
    assertEquals(503, response.getStatus());
    assertEquals("5", response.getHeader("Retry-After"));
  }
}
