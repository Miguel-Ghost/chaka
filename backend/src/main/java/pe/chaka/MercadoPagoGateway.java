package pe.chaka;

import com.fasterxml.jackson.databind.JsonNode;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Map;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class MercadoPagoGateway implements PaymentGateway {
  private final Settings settings;
  private final RestClient client;

  public MercadoPagoGateway(Settings settings) {
    this.settings = settings;
    var factory =
        new JdkClientHttpRequestFactory(
            HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build());
    factory.setReadTimeout(Duration.ofSeconds(12));
    client =
        RestClient.builder().baseUrl("https://api.mercadopago.com").requestFactory(factory).build();
  }

  @Override
  public JsonNode preference(String id, Map<String, Object> body) {
    try {
      return client
          .post()
          .uri("/checkout/preferences")
          .header("Authorization", "Bearer " + settings.get("mp-token"))
          .header("X-Idempotency-Key", id)
          .body(body)
          .retrieve()
          .body(JsonNode.class);
    } catch (Exception e) {
      throw new ApiException(
          502,
          "PAYMENT_PROVIDER",
          "No se pudo abrir el pago. Intenta de nuevo con el mismo pedido.");
    }
  }

  @Override
  public JsonNode payment(String id) {
    if (!id.matches("[0-9]{1,30}")) throw ApiException.bad("Pago inválido.");
    try {
      return client
          .get()
          .uri("/v1/payments/{id}", id)
          .header("Authorization", "Bearer " + settings.get("mp-token"))
          .retrieve()
          .body(JsonNode.class);
    } catch (Exception e) {
      throw new ApiException(
          502,
          "PAYMENT_PROVIDER",
          "No pudimos confirmar el pago con el proveedor. Lo intentaremos nuevamente.");
    }
  }
}
