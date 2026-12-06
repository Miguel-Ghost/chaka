# Verificación — Chaka 3.0

Revisión: 6 de diciembre de 2026. Windows, Chrome, Node.js 24, Java 25 compilando para Java 17, contenedores Linux con Java 17 y PostgreSQL 17.12. También se ejecutaron pruebas API con PostgreSQL 18.7 y usuario sin superusuario.

| Comprobación | Alcance |
| --- | --- |
| 7 pruebas React | Energía, planes, secuencia, decisión, pausa y rechazo de suscripción simulada |
| 23 pruebas Java | 8 recorridos HTTP, 4 validaciones de configuración, 3 de correo, 2 de firma, 3 de buzón y 3 de límites compartidos |
| 4 recorridos Playwright | Escritorio 1440 × 1000 y móvil emulado 390 × 844 |
| Reinicio del JAR | Sesión y avance conservados al detener y arrancar con la misma base |
| Imagen Docker | Compilación y pruebas con Java 17, proceso sin privilegios y PostgreSQL 17 |
| Copia y restauración | Respaldo binario, restauración en base temporal, consulta de tablas y limpieza |

Los recorridos HTTP cubren registro, cookies, CSRF, verificación y recuperación de un solo uso, revocación de sesiones, separación de cuentas, repetición de acciones, validación atómica de lotes, archivos privados, revisión, roles, límites de autenticación, eliminación y laboratorio. Pagos y práctica con IA usan adaptadores simulados: se comprueban firma, montos, aprobación, pausa, devolución, consentimiento, cuota y respaldo.

El navegador prueba alta, verificación, energía y reto; PNG y envío; revisión con cuenta separada; práctica escrita; grabación y reproducción con audio ficticio; recarga sin conexión; dos pestañas offline; sincronización sin pérdidas; siete conceptos; aviso de cobros desactivados; recuperación, acceso desde otro contexto y eliminación. Comprueba errores JavaScript y desbordamiento horizontal en ocho vistas. Se inspeccionaron capturas de escritorio y móvil.

El correo se prueba con emisor simulado, recuperación tras fallo y dos trabajadores concurrentes. La firma admite reintentos antiguos válidos y rechaza alteraciones y fechas futuras. No se usan cuentas de proveedores reales.

El buzón local se prueba con loopback y con una red privada de Docker habilitada explícitamente; rechaza direcciones públicas y no se expone con SMTP ni en producción. Se verifica también registro y acceso al buzón en el contenedor local.

El ensayo de producción usa perfil `prod`, PostgreSQL 17.12 y usuario `chaka_app` sin superusuario. Se comprueban salud, cookie segura, ausencia del buzón local, persistencia al recrear la app y restauración. Caddy se valida sin solicitar un certificado público. Se ejecutan auditorías npm de raíz y frontend. El workflow GitHub está preparado, sin ejecución remota acreditada.

No se contrató hosting ni configuró un dominio público. No se enviaron correos reales, cobros ni llamadas facturadas a OpenAI. No se probó la instalación en teléfono físico. La concurrencia medida y los resultados de carga se documentan por separado en CAPACIDAD_10000.md y RESULTADOS_CARGA.md. Estas integraciones requieren aceptación con cuentas y credenciales propias siguiendo PRODUCCION.md.

Las evidencias y hashes acompañan la distribución. Los resultados describen lo observado; no garantizan ausencia absoluta de fallos en cualquier infraestructura.
