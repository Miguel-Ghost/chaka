package pe.chaka;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.Map;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/billing")
public class BillingController {
  private final BillingService billing;

  public BillingController(BillingService billing) {
    this.billing = billing;
  }

  record Checkout(@NotBlank String plan, @NotBlank @Size(max = 80) String requestId) {}

  @PostMapping("/checkout")
  public Object checkout(Authentication a, @Valid @RequestBody Checkout r) {
    return billing.checkout(a.getName(), r.plan, r.requestId);
  }

  @GetMapping("/orders")
  public Object orders(Authentication a) {
    return billing.orders(a.getName());
  }

  @GetMapping("/orders/{id}")
  public Object order(Authentication a, @PathVariable String id) {
    return billing.order(a.getName(), id);
  }

  @PostMapping("/webhook")
  public Object webhook(
      @RequestParam(name = "data.id", required = false) String id,
      @RequestHeader(name = "X-Request-Id", required = false) String requestId,
      @RequestHeader(name = "X-Signature", required = false) String signature,
      @RequestBody(required = false) JsonNode body) {
    if (body == null || !body.path("type").asText().equals("payment"))
      throw ApiException.bad("Notificación de pago no válida.");
    String bodyId = body.path("data").path("id").asText();
    if (id == null || !id.equals(bodyId))
      throw ApiException.bad("Identificador de notificación no válido.");
    billing.webhook(id, requestId, signature);
    return Map.of("received", true);
  }
}
