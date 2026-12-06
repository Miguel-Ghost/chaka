package pe.chaka;

import java.util.List;
import org.springframework.boot.actuate.health.*;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

@Component("rateLimits")
public class SharedRateLimit implements HealthIndicator {
  private final StringRedisTemplate redis;
  private final Settings settings;
  private static final DefaultRedisScript<Long> INCREMENT =
      new DefaultRedisScript<>(
          "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('PEXPIRE',KEYS[1],ARGV[1])"
              + " end; return n",
          Long.class);

  public SharedRateLimit(StringRedisTemplate redis, Settings settings) {
    this.redis = redis;
    this.settings = settings;
  }

  public boolean distributed() {
    return settings.get("rate-limit-store").equals("redis");
  }

  public boolean allow(String key, int maximum) {
    Long count = redis.execute(INCREMENT, List.of("chaka:rate:" + Accounts.hash(key)), "60000");
    if (count == null) throw new IllegalStateException("Redis no disponible");
    return count <= maximum;
  }

  @Override
  public Health health() {
    if (!distributed()) return Health.up().build();
    try {
      return "PONG"
              .equals(
                  redis.execute(
                      (org.springframework.data.redis.core.RedisCallback<String>) c -> c.ping()))
          ? Health.up().build()
          : Health.down().build();
    } catch (Exception e) {
      return Health.down().build();
    }
  }
}
