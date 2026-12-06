package pe.chaka;

import static org.junit.jupiter.api.Assertions.*;

import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.*;
import org.springframework.mail.*;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.transaction.support.TransactionTemplate;

class MailOutboxTest {
  static class CapturingSender extends JavaMailSenderImpl {
    final List<SimpleMailMessage> delivered = new CopyOnWriteArrayList<>();
    boolean fail;

    @Override
    public void send(SimpleMailMessage... messages) {
      if (fail) throw new MailSendException("Test transport failure");
      delivered.addAll(List.of(messages));
    }
  }

  record Fixture(JdbcTemplate db, CapturingSender sender, MailOutbox job) {}

  Fixture fixture() {
    var source =
        new DriverManagerDataSource(
            "jdbc:h2:mem:mail_"
                + UUID.randomUUID()
                + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1",
            "sa",
            "");
    var db = new JdbcTemplate(source);
    db.execute(
        "CREATE TABLE mail_outbox(id VARCHAR PRIMARY KEY,recipient VARCHAR,subject VARCHAR,body"
            + " TEXT,attempts INT DEFAULT 0,next_attempt BIGINT,sent_at BIGINT,created_at BIGINT)");
    db.update(
        "INSERT INTO mail_outbox(id,recipient,subject,body,next_attempt,created_at)"
            + " VALUES('one','recipient@chaka.test','Verifica tu cuenta','Personal one-use test"
            + " link',0,?)",
        Accounts.now());
    var sender = new CapturingSender();
    var settings =
        new Settings(
            new MockEnvironment()
                .withProperty("chaka.mail-mode", "smtp")
                .withProperty("chaka.mail-from", "Chaka <mail@chaka.test>"));
    return new Fixture(
        db,
        sender,
        new MailOutbox(
            db,
            sender,
            settings,
            new TransactionTemplate(new DataSourceTransactionManager(source))));
  }

  @Test
  void deliveryRedactsBodyAndDoesNotRepeat() {
    var f = fixture();
    f.job.deliver();
    f.job.deliver();
    assertEquals(1, f.sender.delivered.size());
    assertEquals("recipient@chaka.test", f.sender.delivered.get(0).getTo()[0]);
    assertEquals(
        "", f.db.queryForObject("SELECT body FROM mail_outbox WHERE id='one'", String.class));
    assertNotNull(
        f.db.queryForObject("SELECT sent_at FROM mail_outbox WHERE id='one'", Long.class));
  }

  @Test
  void failuresRetryWithoutLosingTheMessage() {
    var f = fixture();
    f.sender.fail = true;
    f.job.deliver();
    assertEquals(
        1, f.db.queryForObject("SELECT attempts FROM mail_outbox WHERE id='one'", Integer.class));
    assertTrue(
        f.db.queryForObject("SELECT next_attempt FROM mail_outbox WHERE id='one'", Long.class)
            > Accounts.now());
    f.sender.fail = false;
    f.db.update("UPDATE mail_outbox SET next_attempt=0");
    f.job.deliver();
    assertEquals(1, f.sender.delivered.size());
  }

  @Test
  void concurrentWorkersDoNotDuplicateDelivery() throws Exception {
    var f = fixture();
    var pool = Executors.newFixedThreadPool(2);
    try {
      var first = pool.submit(f.job::deliver);
      var second = pool.submit(f.job::deliver);
      first.get(10, TimeUnit.SECONDS);
      second.get(10, TimeUnit.SECONDS);
      assertEquals(1, f.sender.delivered.size());
    } finally {
      pool.shutdownNow();
    }
  }
}
