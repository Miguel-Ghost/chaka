package pe.chaka;

import java.util.Map;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class ApiErrors {
  @ExceptionHandler(ApiException.class)
  ResponseEntity<?> api(ApiException e) {
    return ResponseEntity.status(e.status).body(Map.of("error", e.getMessage(), "code", e.code));
  }

  @ExceptionHandler({
    MethodArgumentNotValidException.class,
    HttpMessageNotReadableException.class,
    IllegalArgumentException.class
  })
  ResponseEntity<?> invalid(Exception e) {
    return api(
        ApiException.bad(
            "Revisa los campos enviados. Usa un correo válido y una contraseña de 12 a 128"
                + " caracteres."));
  }

  @ExceptionHandler({NoResourceFoundException.class, NoHandlerFoundException.class})
  ResponseEntity<?> missing(Exception e) {
    return api(new ApiException(404, "NOT_FOUND", "No encontramos ese recurso."));
  }

  @ExceptionHandler(AccessDeniedException.class)
  ResponseEntity<?> forbidden(Exception e) {
    return api(new ApiException(403, "FORBIDDEN", "No tienes permiso para esta acción."));
  }

  @ExceptionHandler(org.springframework.web.HttpRequestMethodNotSupportedException.class)
  ResponseEntity<?> method(Exception e) {
    return api(
        new ApiException(
            405, "METHOD_NOT_ALLOWED", "Ese método no está permitido para este recurso."));
  }

  @ExceptionHandler(DataIntegrityViolationException.class)
  ResponseEntity<?> conflict(Exception e) {
    return api(
        new ApiException(
            409, "CONFLICT", "El registro cambió o ya existe. Actualiza e intenta de nuevo."));
  }

  @ExceptionHandler(Exception.class)
  ResponseEntity<?> other(Exception e) {
    LoggerFactory.getLogger(ApiErrors.class)
        .error("Request failed: {}", e.getClass().getSimpleName());
    return api(
        new ApiException(
            500, "INTERNAL_ERROR", "No pudimos completar la solicitud. Intenta de nuevo."));
  }
}
