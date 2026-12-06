package pe.chaka;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

@Service
public class BillingService {
  private final JdbcTemplate db;
  private final Settings settings;
  private final PaymentGateway gateway;
  private final Accounts accounts;
  private final WorkspaceService work;
  private final TransactionTemplate tx;

  public BillingService(
      JdbcTemplate db,
      Settings settings,
      PaymentGateway gateway,
      Accounts accounts,
      WorkspaceService work,
      TransactionTemplate tx) {
    this.db = db;
    this.settings = settings;
    this.gateway = gateway;
    this.accounts = accounts;
    this.work = work;
    this.tx = tx;
  }

  public Object checkout(String userId, String plan, String requestId) {
    enabled();
    accounts.requireVerified(userId);
    if (!List.of("weekly", "monthly").contains(plan) || !requestId.matches("[a-zA-Z0-9_-]{8,80}"))
      throw ApiException.bad("Plan o pedido inválido.");
    if (work.state(userId).withArray("/completed").size() < 7)
      throw ApiException.bad("Completa la ruta gratuita antes de comprar un pase.");
    Map<String, Object> order =
        tx.execute(
            status -> {
              db.queryForList("SELECT user_id FROM workspaces WHERE user_id=? FOR UPDATE", userId);
              var rows =
                  db.queryForList(
                      "SELECT * FROM billing_orders WHERE user_id=? AND request_id=?",
                      userId,
                      requestId);
              if (!rows.isEmpty()) {
                if (!rows.get(0).get("plan").equals(plan))
                  throw new ApiException(
                      409, "ORDER_CONFLICT", "El pedido corresponde a otro plan.");
                return rows.get(0);
              }
              String id = UUID.randomUUID().toString();
              db.update(
                  "INSERT INTO"
                      + " billing_orders(id,user_id,request_id,plan,amount,currency,status,created_at)"
                      + " VALUES(?,?,?,?,?,'PEN','created',?)",
                  id,
                  userId,
                  requestId,
                  plan,
                  amount(plan),
                  Accounts.now());
              return db.queryForMap("SELECT * FROM billing_orders WHERE id=?", id);
            });
    if (order.get("checkout_url") == null) {
      String id = order.get("id").toString();
      String back = settings.origin() + "/#/pago?pedido=" + id;
      var body =
          Map.<String, Object>of(
              "items",
              List.of(
                  Map.of(
                      "id",
                      plan,
                      "title",
                      plan.equals("weekly")
                          ? "Chaka: siete días activos"
                          : "Chaka: treinta días activos",
                      "quantity",
                      1,
                      "unit_price",
                      amount(plan),
                      "currency_id",
                      "PEN")),
              "payer",
              Map.of("email", accounts.find(userId).email()),
              "external_reference",
              id,
              "notification_url",
              settings.origin() + "/api/billing/webhook",
              "back_urls",
              Map.of("success", back, "pending", back, "failure", back),
              "auto_return",
              "approved",
              "statement_descriptor",
              "CHAKA");
      JsonNode response = gateway.preference(id, body);
      String url =
          response
              .path(settings.get("mp-live").equals("true") ? "init_point" : "sandbox_init_point")
              .asText();
      URI uri = URI.create(url);
      if (!"https".equals(uri.getScheme())
          || uri.getHost() == null
          || !(uri.getHost().equals("mercadopago.com.pe")
              || uri.getHost().endsWith(".mercadopago.com.pe")
              || uri.getHost().endsWith(".mercadopago.com")))
        throw new ApiException(
            502, "PAYMENT_PROVIDER", "El proveedor devolvió una dirección de pago no válida.");
      db.update(
          "UPDATE billing_orders SET preference_id=?,checkout_url=? WHERE id=?",
          response.path("id").asText(),
          url,
          id);
      order = db.queryForMap("SELECT * FROM billing_orders WHERE id=?", id);
    }
    return Map.of("orderId", order.get("id"), "url", order.get("checkout_url"));
  }

  public void webhook(String paymentId, String requestId, String signature) {
    enabled();
    validateSignature(paymentId, requestId, signature, settings.get("mp-secret"), Accounts.now());
    JsonNode payment = gateway.payment(paymentId);
    applyPayment(payment);
  }

  void applyPayment(JsonNode p) {
    String id = p.path("external_reference").asText();
    if (!id.matches("[a-zA-Z0-9-]{36}")) throw ApiException.bad("Referencia de pago inválida.");
    tx.executeWithoutResult(
        status -> {
          var before = db.queryForList("SELECT user_id FROM billing_orders WHERE id=?", id);
          if (before.isEmpty()) throw new ApiException(404, "NOT_FOUND", "Pedido no encontrado.");
          String user = before.get(0).get("user_id").toString();
          db.queryForList("SELECT user_id FROM workspaces WHERE user_id=? FOR UPDATE", user);
          var order = db.queryForMap("SELECT * FROM billing_orders WHERE id=? FOR UPDATE", id);
          BigDecimal actual;
          try {
            actual = new BigDecimal(p.path("transaction_amount").asText());
          } catch (Exception e) {
            throw ApiException.bad("Monto de pago inválido.");
          }
          if (actual.compareTo((BigDecimal) order.get("amount")) != 0
              || !p.path("currency_id").asText().equals("PEN")
              || p.path("live_mode").asBoolean() != settings.get("mp-live").equals("true"))
            throw ApiException.bad(
                "El pago no coincide con el monto, la moneda o el entorno del pedido.");
          String paymentId = p.path("id").asText(), state = p.path("status").asText();
          if (!paymentId.matches("[0-9]{1,30}")) throw ApiException.bad("Pago inválido.");
          if ("approved".equals(state)) {
            if (order.get("paid_at") != null) return;
            Long expiry =
                db.queryForObject(
                    "SELECT MAX(expires_at+CASE WHEN paused_at IS NULL THEN 0 ELSE ?-paused_at END)"
                        + " FROM billing_orders WHERE user_id=? AND status='approved'",
                    Long.class,
                    Accounts.now(),
                    user);
            long baseline = Math.max(Accounts.now(), expiry == null ? 0 : expiry),
                until = baseline + (order.get("plan").equals("weekly") ? 7 : 30) * 86400000L;
            boolean paused = work.state(user).path("paused").asBoolean();
            db.update(
                "UPDATE billing_orders SET"
                    + " status='approved',provider_payment_id=?,paid_at=?,expires_at=?,paused_at=?"
                    + " WHERE id=?",
                paymentId,
                Accounts.now(),
                until,
                paused ? Accounts.now() : null,
                id);
            accounts.audit(user, "PAYMENT_APPROVED", id);
            db.update(
                "UPDATE workspaces SET revision=revision+1,updated_at=? WHERE user_id=?",
                Accounts.now(),
                user);
          } else if (List.of("refunded", "charged_back", "cancelled").contains(state)) {
            if (order.get("provider_payment_id") == null
                || order.get("provider_payment_id").equals(paymentId)) {
              db.update(
                  "UPDATE billing_orders SET status=?,provider_payment_id=?,paused_at=NULL WHERE"
                      + " id=?",
                  state,
                  paymentId,
                  id);
              accounts.audit(user, "PAYMENT_REVOKED", id);
              db.update(
                  "UPDATE workspaces SET revision=revision+1,updated_at=? WHERE user_id=?",
                  Accounts.now(),
                  user);
            }
          } else if (order.get("paid_at") == null)
            db.update(
                "UPDATE billing_orders SET status=? WHERE id=?",
                List.of("pending", "in_process", "rejected").contains(state) ? state : "pending",
                id);
        });
  }

  public Object orders(String user) {
    return db.queryForList(
        "SELECT id,plan,amount,currency,status,created_at AS \"createdAt\",paid_at AS"
            + " \"paidAt\",expires_at AS \"expiresAt\",paused_at AS \"pausedAt\" FROM"
            + " billing_orders WHERE user_id=? ORDER BY created_at DESC LIMIT 30",
        user);
  }

  public Object order(String user, String id) {
    var rows =
        db.queryForList(
            "SELECT id,plan,amount,currency,status,expires_at AS \"expiresAt\" FROM billing_orders"
                + " WHERE user_id=? AND id=?",
            user,
            id);
    if (rows.isEmpty()) throw new ApiException(404, "NOT_FOUND", "Pedido no encontrado.");
    return rows.get(0);
  }

  private void enabled() {
    if (!settings.get("billing-mode").equals("mercadopago"))
      throw new ApiException(
          503,
          "BILLING_UNAVAILABLE",
          "Los pases de pago todavía no están habilitados. Tu ruta gratuita sigue disponible.");
  }

  static BigDecimal amount(String plan) {
    return new BigDecimal(plan.equals("weekly") ? "4.00" : "12.00");
  }

  public static void validateSignature(
      String id, String requestId, String signature, String secret, long now) {
    try {
      if (id == null
          || !id.matches("[0-9]{1,30}")
          || requestId == null
          || !requestId.matches("[a-zA-Z0-9_-]{8,128}")
          || signature == null) throw new IllegalArgumentException();
      Map<String, String> parts = new HashMap<>();
      for (String part : signature.split(",")) {
        String[] pair = part.strip().split("=", 2);
        if (pair.length == 2) parts.put(pair[0], pair[1]);
      }
      String ts = parts.get("ts"), given = parts.get("v1");
      if (ts == null
          || !ts.matches("[0-9]{10,13}")
          || given == null
          || !given.matches("[a-fA-F0-9]{64}")) throw new IllegalArgumentException();
      long time = Long.parseLong(ts);
      if (ts.length() == 10) time *= 1000;
      // Older signed retries are safe: each notification re-reads the provider and applies once.
      if (time > now + 300000) throw new IllegalArgumentException();
      var mac = Mac.getInstance("HmacSHA256");
      mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
      byte[] expected =
          mac.doFinal(
              ("id:" + id + ";request-id:" + requestId + ";ts:" + ts + ";")
                  .getBytes(StandardCharsets.UTF_8));
      if (!MessageDigest.isEqual(expected, HexFormat.of().parseHex(given)))
        throw new IllegalArgumentException();
    } catch (Exception e) {
      throw new ApiException(401, "INVALID_WEBHOOK", "La firma de la notificación no es válida.");
    }
  }
}
