# Chaka 3.0 — capacidad y aceptación

Chaka dispone ahora de dos instancias Java detrás de Caddy, sesiones persistentes compartidas en PostgreSQL y límites de tráfico compartidos en Redis. El objetivo de esta distribución es una comunidad de **10 000 cuentas registradas**. La concurrencia se mide aparte: una cuenta registrada no equivale a una petición por segundo ni a una persona activa continuamente.

El detalle observado de carga se encuentra en **[RESULTADOS_CARGA.md](RESULTADOS_CARGA.md)** y los datos originales en `docs/evidencia/capacidad`. No se acredita el uso simultáneo de 10 000 personas reales ni una disponibilidad absoluta en cualquier servidor.

## Arquitectura entregada

```mermaid
flowchart LR
    U[Web y PWA · React] --> C[Caddy · HTTPS y balanceo]
    C --> A[Java · instancia 1]
    C --> B[Java · instancia 2]
    A --> P[(PostgreSQL · cuentas, sesiones y archivos)]
    B --> P
    A --> R[(Redis · límites compartidos)]
    B --> R
    A -. Servicios opcionales .-> E[SMTP · Mercado Pago · OpenAI]
    B -. Servicios opcionales .-> E
```

- Las sesiones no dependen de permanecer en un servidor concreto. Se comprueba una sesión y su CSRF directamente contra ambas instancias.
- El servidor limita las peticiones autenticadas por cuenta, para que varios participantes en una misma red no consuman el mismo cupo de la API. Las operaciones de autenticación mantienen un límite de 20 por minuto y dirección IP, además del bloqueo temporal por intentos fallidos de la cuenta.
- Redis incrementa y caduca los contadores en una operación Lua atómica. Si falla, las operaciones de API se detienen con 503 y la disponibilidad pasa a DOWN; el sistema no omite silenciosamente los límites.
- Caddy usa comprobaciones de salud, selección por conexiones y reintentos de lectura acotados. Las modificaciones no se repiten indiscriminadamente. La cola de sincronización identifica cada acción y Java evita aplicar dos veces el mismo cambio.
- Hay índices para cuentas, pedidos, colas y referencias. La administración permite buscar por inicio de nombre/correo, filtrar roles y consultar treinta cuentas por página.
- Los archivos web con nombre versionado admiten caché pública de larga duración. Las respuestas privadas de API no se guardan en el service worker. La sincronización periódica del cliente se espacia cuando la pestaña está oculta y respeta las esperas indicadas por el servidor.

Dos procesos Java en un mismo servidor no eliminan el riesgo de caída del servidor físico, de PostgreSQL o de Redis. El Compose es una base operativa; una disponibilidad contractual exige separar fallos, utilizar servicios redundantes, monitorización y procedimientos probados en la infraestructura elegida.

## Qué mide el ensayo

El script crea una base exclusiva `chaka_load_capacity` con 10 000 cuentas ficticias, 1 000 sesiones y 1 000 PNG privados de 1 314 bytes. Las sesiones se preparan antes de medir: **no es una prueba de inicio de sesión masivo**. No contacta correo, pagos ni IA reales.

Cada usuario virtual consulta su estado, guarda periódicamente un cambio de energía y descarga su propio archivo. Entre iteraciones espera entre uno y dos segundos. La carga sube por etapas y permanece treinta segundos en el pico, con un total de 115 segundos más finalización. Es un ensayo de pico, no una prueba de resistencia de varios días.

Los criterios finales son cero errores HTTP inesperados, todas las comprobaciones funcionales correctas y p95 inferior a un segundo. El p95 se refiere al conjunto de peticiones de esta mezcla: no garantiza que cada petición individual tarde menos de un segundo. Los máximos y medias se conservan en los JSON originales.

Después de medir se comprueban continuidad al detener una instancia y rechazo/recuperación al detener Redis. Los archivos de diagnóstico distinguen errores HTTP por código. El transporte del banco es HTTP en loopback, con perfil `prod` en Java; no mide latencia de Internet ni establece un certificado público.

## Repetir

Requisitos: Docker y Node.js 24, recursos libres y puertos locales 9090–9092. El banco está aislado del Compose de producción.

```sh
npm run test:capacity
npm run test:capacity -- --vus=1000
```

Por defecto utiliza cien usuarios virtuales. Construye las imágenes de producción y del generador de datos de prueba. El generador existe solo en la etapa Docker `capacity` y en las fuentes de pruebas; no está incluido en el JAR o imagen de producción.

El resultado se guarda en `.capacity-local/results`. Los secretos se generan localmente y no se imprimen. Al terminar se retiran únicamente los contenedores y volúmenes del proyecto de ensayo `chaka-capacity-v3`. Para conservarlos mientras investigas:

```sh
npm run test:capacity -- --vus=1000 --keep
npm run capacity:stop
```

`--skip-build` reutiliza las imágenes construidas; úsalo solo cuando su código sea el que quieres medir. No apuntes estos datos o scripts destructivos a una base con usuarios reales. El generador exige una base con prefijo `chaka_load_`; se niega a ejecutarse con perfil `prod` y rechaza una base que ya tenga participantes.

## Dimensionar el servicio real

El ensayo se ejecuta en un equipo Windows con 16 procesadores lógicos y aproximadamente 16 GB de RAM; Docker dispone de aproximadamente 7,4 GiB. El generador comparte ese mismo equipo con la aplicación. Cada instancia Java tiene un límite de 768 MiB y quince conexiones JDBC; PostgreSQL, 1 GiB y cien conexiones; Redis y Caddy, 256 MiB cada uno. El número de peticiones por segundo depende de la CPU, el disco y la red reales.

Como candidato inicial para validar esta configuración, considera un servidor de 8 vCPU y 8 GB de RAM, o servicios separados equivalentes. Es una hipótesis de dimensionamiento: debe aceptarse con las mediciones en el hosting elegido antes de prometer capacidad. Usa almacenamiento persistente, monitorización de salud y CPU, tiempos de base, conexiones, espacio, correo y colas de revisión.

Calcula el disco con los adjuntos reales. El límite actual permite 15 archivos de hasta 1 MB por cuenta: 10 000 cuentas podrían acumular **150 GB de adjuntos**, antes de tablas, índices, acciones y respaldos. El ensayo con PNG pequeños no certifica ese volumen. Las copias y su retención necesitan espacio adicional y un destino separado.

El correo de verificación, los cobros y la IA tienen cuotas y tiempos propios. El límite de autenticación por IP afecta las altas o inicios de sesión simultáneos desde una red compartida; no está representado por las sesiones preparadas del banco. Una campaña masiva necesita aceptar también esos flujos con el proveedor y el patrón real de usuarios. La revisión humana necesita capacidad del equipo, no solo del servidor.

Para acreditar 10 000 usuarios simultáneos se requiere un banco distribuido, suficientes sesiones, pruebas sostenidas, arranques en frío, subida de archivos representativos y aceptación de los servicios externos en el entorno final. Esa cifra no se extrapola de los resultados de 1 000 usuarios virtuales.

Referencias de implementación: [Spring y Redis](https://docs.spring.io/spring-boot/3.5/reference/data/nosql.html), [contadores atómicos Redis](https://redis.io/docs/latest/commands/incr/), [balanceo y reintentos Caddy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy) y [criterios k6](https://grafana.com/docs/k6/latest/using-k6/thresholds/).
