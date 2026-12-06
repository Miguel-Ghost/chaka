# Resultados de carga — Chaka 3.0

Pruebas locales del 6 de diciembre de 2026. **10 000 cuentas registradas**, dos instancias Java y sesiones compartidas. El ensayo final alcanzó **1 000 usuarios virtuales de API**, con todas sus comprobaciones funcionales correctas.

| Pico de usuarios virtuales | Peticiones | Peticiones/s promedio | Latencia p95 | Errores HTTP |
| --- | --- | --- | --- | --- |
| 100 | 7 298 | 62.8 | 32.7 ms | 0.00 % |
| 1 000 | 70 992 | 607.8 | 187.0 ms | 0.00 % |

![Resultados observados](evidencia/capacidad/rendimiento.png)

En el ensayo final se realizaron **70 992 peticiones**; todas las respuestas medidas cumplieron las validaciones del flujo. La latencia media fue 50.9 ms y la máxima 1132.7 ms. El p95 no significa que todas las peticiones respondan por debajo de ese valor.

La mezcla consulta el avance, guarda energía con CSRF y descarga PNG privados de 1 314 bytes; cada usuario espera entre uno y dos segundos. La rampa dura 115 segundos, incluidos treinta segundos en el pico. El promedio de peticiones/s corresponde al ensayo completo, no solo al tramo de mayor carga.

También pasaron las comprobaciones de acceso en ambas instancias, propietario de archivos, filtros administrativos, repetición idempotente, límites compartidos, continuidad después de detener una instancia y rechazo/recuperación al detener Redis.

El ensayo inicial de 1 000 usuarios registró 329 errores de 69 198 peticiones. Se conservan sus datos. El banco tenía tiempos de salud más agresivos que la configuración objetivo. Se unificaron los tiempos, se añadió diagnóstico de errores y se repitió con un criterio de cero errores. La prueba de parada de una instancia también detectó una ventana de reintento menor que el tiempo de conexión; se corrigió y se repitió el recorrido completo. Los resultados finales corresponden a la configuración corregida.

Los resultados no certifican 10 000 personas simultáneas. Las sesiones se prepararon antes de medir; no se miden altas o inicios de sesión masivos, contraseñas, pagos, correo, IA, cargas de 1 MB, red pública ni teléfonos físicos. Tampoco constituyen una prueba prolongada de disponibilidad. El transporte del banco es HTTP local con perfil prod en Java.

Consulta [CAPACIDAD_10000.md](CAPACIDAD_10000.md) para recursos, arquitectura, repetición, dimensionamiento y aceptación en el hosting final.

Evidencias originales: [ensayo final](evidencia/capacidad/1000-usuarios-final-report.json), [salida k6 final](evidencia/capacidad/1000-usuarios-final-k6.json), [base de 100 usuarios](evidencia/capacidad/100-usuarios-report.json) y [ensayo inicial con errores](evidencia/capacidad/1000-usuarios-inicial-report.json).
