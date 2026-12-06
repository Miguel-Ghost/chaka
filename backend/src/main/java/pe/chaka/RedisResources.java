package pe.chaka;

import io.lettuce.core.resource.DefaultClientResources;
import org.springframework.context.annotation.*;

@Configuration
class RedisResources {
  @Bean(destroyMethod = "shutdown")
  DefaultClientResources redisClientResources() {
    return DefaultClientResources.builder()
        .ioThreadPoolSize(2)
        .computationThreadPoolSize(2)
        .build();
  }
}
