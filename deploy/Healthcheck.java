import java.net.URI;
import java.net.http.*;
import java.time.Duration;
public final class Healthcheck {
    public static void main(String[] args)throws Exception {
        var r=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build().send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:8080/actuator/health/readiness")).timeout(Duration.ofSeconds(5)).GET().build(),HttpResponse.BodyHandlers.discarding());
        if(r.statusCode()!=200)System.exit(1);
    }
}
