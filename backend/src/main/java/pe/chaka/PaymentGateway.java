package pe.chaka;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;

public interface PaymentGateway {
  JsonNode preference(String orderId, Map<String, Object> body);

  JsonNode payment(String paymentId);
}
