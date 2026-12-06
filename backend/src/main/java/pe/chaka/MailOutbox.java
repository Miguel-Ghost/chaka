package pe.chaka;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

@Component
public class MailOutbox {
  private final JdbcTemplate db;
  private final JavaMailSender mail;
  private final Settings settings;
  private final TransactionTemplate tx;

  public MailOutbox(
      JdbcTemplate db, JavaMailSender mail, Settings settings, TransactionTemplate tx) {
    this.db = db;
    this.mail = mail;
    this.settings = settings;
    this.tx = tx;
  }

  @Scheduled(fixedDelay = 10000, initialDelay = 5000)
  public void deliver() {
    if (!settings.get("mail-mode").equals("smtp")) return;
    for (int i = 0; i < 5; i++) {
      Boolean found =
          tx.execute(
              status -> {
                var rows =
                    db.queryForList(
                        "SELECT * FROM mail_outbox WHERE sent_at IS NULL AND attempts<6 AND"
                            + " next_attempt<=? ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED",
                        Accounts.now());
                if (rows.isEmpty()) return false;
                var row = rows.get(0);
                String id = row.get("id").toString();
                try {
                  var m = new SimpleMailMessage();
                  m.setFrom(settings.get("mail-from"));
                  m.setTo(row.get("recipient").toString());
                  m.setSubject(row.get("subject").toString());
                  m.setText(row.get("body").toString());
                  mail.send(m);
                  db.update(
                      "UPDATE mail_outbox SET sent_at=?,body='' WHERE id=?", Accounts.now(), id);
                } catch (Exception e) {
                  int attempt = ((Number) row.get("attempts")).intValue() + 1;
                  db.update(
                      "UPDATE mail_outbox SET attempts=?,next_attempt=? WHERE id=?",
                      attempt,
                      Accounts.now() + Math.min(3600000, 30000L * (1L << attempt)),
                      id);
                }
                return true;
              });
      if (!Boolean.TRUE.equals(found)) break;
    }
  }

  @Scheduled(fixedDelay = 3600000, initialDelay = 60000)
  public void clean() {
    db.update("DELETE FROM account_tokens WHERE expires_at<?", Accounts.now());
    db.update(
        "DELETE FROM mail_outbox WHERE sent_at IS NOT NULL AND created_at<?",
        Accounts.now() - 7 * 86400000L);
    db.update(
        "UPDATE mail_outbox SET body='' WHERE attempts>=6 AND created_at<?",
        Accounts.now() - 2 * 86400000L);
  }
}
