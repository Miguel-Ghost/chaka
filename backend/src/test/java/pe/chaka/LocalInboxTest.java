package pe.chaka;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.mock.web.MockHttpServletRequest;

class LocalInboxTest {
  private MockEnvironment local() {
    return new MockEnvironment()
        .withProperty("chaka.origin", "http://127.0.0.1:8080")
        .withProperty("chaka.mail-mode", "local");
  }

  private Object read(MockEnvironment env, String address) throws Exception {
    var request = new MockHttpServletRequest();
    request.setRemoteAddr(address);
    return new LocalInbox(mock(JdbcTemplate.class), new Settings(env)).mail(request);
  }

  @Test
  void defaultMailboxAcceptsOnlyLoopback() {
    assertDoesNotThrow(() -> read(local(), "127.0.0.1"));
    assertDoesNotThrow(() -> read(local(), "::1"));
    assertThrows(ApiException.class, () -> read(local(), "172.18.0.1"));
    assertThrows(ApiException.class, () -> read(local(), "198.51.100.1"));
  }

  @Test
  void explicitLocalDockerBridgeStillRejectsPublicAddresses() {
    var env = local().withProperty("chaka.local-mailbox-private", "true");
    assertDoesNotThrow(() -> read(env, "172.18.0.1"));
    assertThrows(ApiException.class, () -> read(env, "198.51.100.1"));
    env.withProperty("chaka.origin", "https://app.chaka.test");
    assertThrows(ApiException.class, () -> read(env, "172.18.0.1"));
  }

  @Test
  void productionAndSmtpNeverExposeMailbox() {
    var env = local().withProperty("chaka.local-mailbox-private", "true");
    env.setActiveProfiles("prod");
    assertThrows(ApiException.class, () -> read(env, "127.0.0.1"));
    assertThrows(
        ApiException.class,
        () -> read(local().withProperty("chaka.mail-mode", "smtp"), "127.0.0.1"));
  }
}
