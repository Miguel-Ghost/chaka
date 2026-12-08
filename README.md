# Chaka 3.0 — Web y PWA · React + Java

Plataforma de exploración vocacional del Grupo 4, FIIS – UNI. Conserva la identidad visual de Chaka e incorpora cuentas recuperables, permisos individuales, PostgreSQL, Redis, sincronización sin conexión y un despliegue con HTTPS. El reto gratuito de siete días permite explorar diseño para un negocio cercano.

## Demo gratuita en Render

El archivo `render.yaml` despliega la web, API Java y PWA en un único servicio **Free**, con acceso de invitado sin correo ni pagos. Consulta [las instrucciones y límites de la demostración](docs/RENDER.md). Los datos son temporales y pueden borrarse al reiniciarse el servicio.

## Abrir la versión incluida

Extrae todo el ZIP. En Windows abre **iniciar-chaka.cmd** y visita **http://127.0.0.1:8080**. Requiere Java 17–25. El JAR incluye React y sus dependencias; para abrirlo no necesitas Node, Maven ni una base externa. Mantén abierta la ventana; Ctrl+C detiene el servidor.

En una terminal de Windows, macOS o Linux:

```sh
java -jar backend/build/chaka-server.jar
```

Este inicio usa el perfil `local`, guarda H2 en `data/chaka-v2` y muestra los enlaces de verificación y recuperación en **Buzón local** (`/#/buzon`). No envía correos reales. Crea tu cuenta; no se distribuyen cuentas ni contraseñas de acceso.

También puedes usar `docker compose up --build` para una ejecución local en `127.0.0.1:8080`. Ese Compose permite el buzón desde su red privada y conserva H2 en un volumen. El buzón nunca se activa en el perfil de producción.

Para crear un administrador local en el primer inicio, define estas variables en PowerShell y ejecuta el JAR en la misma sesión. Usa un correo nuevo y una contraseña de al menos 16 caracteres:

```powershell
$env:BOOTSTRAP_ADMIN_EMAIL = Read-Host 'Correo del administrador local'
$env:BOOTSTRAP_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Contraseña inicial' -AsSecureString)).Password
java -jar backend/build/chaka-server.jar
```

El administrador entra normalmente, abre **Equipo** y asigna el rol Revisor a cuentas individuales. **Revisión** muestra las entregas. No existe una clave compartida. Estas variables no cambian la contraseña de un administrador ya creado.

## Qué funciona

- Registro, sesiones, verificación de correo, recuperación y cambio de contraseña, exportación de datos y eliminación de cuenta con contraseña.
- Reto gratuito de siete días; planes de 5, 15 o 30 minutos según energía, pausa, reflexiones, progreso e insignia de participación.
- Taller con nombre, frase, símbolo, cuatro paletas, guardado y exportación real PNG/SVG. Kit PDF descargable.
- Entregas privadas PNG, JPEG o PDF de hasta 1 MB; máximo quince por cuenta. Revisión humana con fortaleza y mejora.
- **Mi ruta**: tema libre, objetivo, nivel y horario; sesiones con actividades, recursos y comprobaciones. Hasta cinco rutas por cuenta, notas, sesiones realizadas, descarga y trabajo sin conexión. Temarios de POO, SQL, algoritmos, React, Java, Python, desarrollo web, Excel, inglés, diseño, álgebra y React + Java; para temas no cubiertos se solicitan de dos a seis subtemas propios. Las sesiones alternan explicación, práctica aplicada, casos nuevos y revisión sin repetir el mismo ejercicio.
- IndexedDB con cola por cuenta, coordinación entre pestañas, sincronización idempotente y detección de cambio de sesión. Sesiones y avance persisten en la base del servidor.
- Laboratorio con tres proyectos y 21 actividades: marca, publicación y portafolio. Un pase confirmado habilita el contenido; el administrador puede consultarlo para revisarlo.
- Integraciones opcionales de Mercado Pago y OpenAI, panel de usuarios y roles, auditoría, límites de solicitudes y copias de seguridad.

Por defecto los cobros están desactivados y la práctica usa guías preparadas. La interfaz lo indica. Los pases son compras únicas de S/ 4 por siete días activos o S/ 12 por treinta días activos, sin renovación automática. Java comprueba proveedor, firma, monto y moneda; la pantalla de retorno no concede acceso. La pausa conserva el tiempo restante; una devolución o contracargo revoca el pase correspondiente.

Si se activa la IA, requiere correo verificado y consentimiento antes de enviar texto, limita a seis respuestas por cuenta y día, modera el contenido y ofrece una guía identificada cuando falla. No representa familiares reales ni promete empleo o ingresos.

## PWA y uso sin conexión

Abre Chaka con conexión, inicia sesión y deja cargar la interfaz. Chrome y Edge ofrecen **Instalar Chaka**; en iPhone: Compartir → Añadir a pantalla de inicio. En un teléfono se necesita el dominio publicado con **HTTPS**. `127.0.0.1` identifica el dispositivo donde se abre, no la computadora desde otro teléfono.

El service worker conserva recursos públicos y el kit; nunca guarda respuestas de `/api`. IndexedDB conserva el avance y las acciones pendientes. Puedes seguir el reto y preparar entregas sin conexión. Al reconectar se envían sin duplicarse, incluso entre pestañas. Ajustes permite sincronizar, ver rechazos y descartar una acción fallida.

El primer acceso, iniciar sesión en otro dispositivo, pagos, IA, revisión y descarga del servidor requieren conexión. Un proyecto del laboratorio ya abierto puede consultarse desde su copia local. Cerrar sesión borra los datos privados del dispositivo y exige resolver los pendientes. Limpiar el navegador borra lo que aún no se haya sincronizado. La PWA muestra un aviso para aplicar actualizaciones.

## Capacidad y nueva interfaz

La portada, el resumen del participante y la navegación se renovaron conservando la identidad de Chaka. La administración incorpora búsqueda y filtros de permisos. Se incluye un banco reproducible de 10 000 cuentas ficticias y hasta 1 000 usuarios virtuales de API, con pruebas entre instancias y de recuperación.

Consulta **[docs/CAPACIDAD_10000.md](docs/CAPACIDAD_10000.md)** y **[docs/RESULTADOS_CARGA.md](docs/RESULTADOS_CARGA.md)**. Las cuentas registradas y los usuarios simultáneos son cantidades distintas.

## Publicar

Sigue **[docs/PRODUCCION.md](docs/PRODUCCION.md)**: Docker, PostgreSQL 17, Caddy, generación de secretos, validación, HTTPS y restauración de copias.

Se necesita servidor, dominio y correo SMTP operativo. Mercado Pago y OpenAI requieren credenciales propias si se activan. No se incluyen secretos ni se publicó un dominio desde este paquete. Correo, pago real e instalación física en Android/iPhone deben aceptarse en el entorno final.

## Desarrollo

Requisitos: Node.js 24, npm, JDK 17–25 y Maven 3.6.3 o superior en PATH. Detén el JAR antes de reconstruirlo en Windows.

```sh
npm ci
npm ci --prefix frontend
npm run build
npm start
```

La compilación ejecuta las pruebas Java y genera `backend/build/chaka-server.jar`. Para recarga automática, mantén Java en 8080 y ejecuta `npm --prefix frontend run dev`. Vite reenvía `/api` a Java. El service worker se prueba en la compilación, no en el servidor de desarrollo.

```sh
npm test
npm run test:runtime
npx playwright install chromium
npm run test:e2e
```

Playwright crea un servidor temporal en 8085 y cuentas ficticias; prueba escritorio y móvil. No lo apuntes a un servicio con usuarios reales. `CHAKA_BROWSER_EXECUTABLE` permite usar un Chrome instalado. Para probar Java con PostgreSQL define `CHAKA_TEST_DATABASE_URL`, `CHAKA_TEST_DATABASE_USER` y `CHAKA_TEST_DATABASE_PASSWORD` contra una base **exclusiva para pruebas**: las pruebas vacían sus tablas. Sin estas variables se usa H2 en memoria.

El workflow `.github/workflows/verify.yml` prepara compilación, auditorías npm, Java/PostgreSQL, navegador, reinicio y Docker. No se ejecutó remotamente en GitHub desde esta entrega.

## Arquitectura

```mermaid
flowchart LR
    R[React · web y PWA] <-->|Acciones por cuenta| I[IndexedDB · cola local]
    R --> S[Service worker · recursos públicos]
    R <-->|HTTPS · sesión HttpOnly · CSRF| C[Caddy]
    C --> J[Spring Boot · Java 17]
    J --> D[(PostgreSQL · Flyway)]
    J --> M[SMTP · verificación y recuperación]
    J -. Opcional .-> P[Mercado Pago]
    P -. Webhook firmado .-> J
    J -. Consentimiento .-> A[OpenAI · texto moderado]
```

| Ruta | Contenido |
| --- | --- |
| `frontend/src` | Interfaz, HTTP, reglas, IndexedDB y sesión |
| `frontend/dist` | Cliente compilado |
| `backend/src/main/java/pe/chaka` | API, cuentas, archivos, roles y proveedores |
| `backend/src/main/resources/db/migration` | Migraciones y sesiones persistentes |
| `backend/src/test` | Pruebas de API, configuración, correo y firma |
| `backend/build/chaka-server.jar` | Aplicación Java ejecutable |
| `shared` | Reto y proyectos del laboratorio |
| `deploy` | Proxy, usuario de base y comprobación de salud |
| `scripts` | Compilación, inicio, configuración, copias y pruebas |
| `tests/e2e` | Recorridos completos en navegador |
| `docs` | Producción, demostración y evidencia |

En producción, la app usa PostgreSQL sin superusuario. Guarda contraseñas con PBKDF2 y tokens de correo de un solo uso como hash. Revoca sesiones al cambiar o recuperar la contraseña. Los archivos y cambios se escriben en una transacción. La API valida propietario, permisos, tamaños y secuencia; React no decide si un pago está aprobado.

La distribución incorpora dos instancias Java, sesiones PostgreSQL y límites Redis compartidos. Consulta docs/CAPACIDAD_10000.md para los resultados con 10 000 cuentas, la concurrencia medida y sus límites. No constituye una garantía de alta disponibilidad de toda la infraestructura. El almacenamiento experimental del prototipo 1 no se migra automáticamente; conserva esa distribución y sus copias si necesitas revisar su avance.

Consulta **[docs/VERIFICACION.md](docs/VERIFICACION.md)** y **[docs/DEMO.md](docs/DEMO.md)**. Referencias oficiales: [Spring Boot](https://docs.spring.io/spring-boot/3.5/system-requirements.html), [Spring Security](https://docs.spring.io/spring-security/reference/6.5/servlet/exploits/csrf.html), [Mercado Pago](https://www.mercadopago.com.pe/developers/en/reference/online-payments/checkout-pro-preferences/create-preference/post), [OpenAI](https://developers.openai.com/api/docs/guides/structured-outputs) y [Caddy](https://caddyserver.com/docs/automatic-https).
