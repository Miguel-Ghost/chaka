# Publicar Chaka 3.0

El paquete despliega React, dos instancias Java, PostgreSQL, Redis y HTTPS. Necesitas servidor y dominio propios. Configura secretos en el servidor o su gestor de secretos, sin enviarlos por chat ni incluirlos en un ZIP.

## 1. Servidor y dominio

Usa Linux con Docker Engine, Docker Compose, Node.js 24 para los scripts y espacio persistente para base y copias. Como referencia para construir la imagen allí, considera un candidato de 8 vCPU y 8 GB de RAM, sujeto a medición en tu hosting; no es una capacidad de usuarios medida. Apunta DNS al servidor y permite 80/TCP y 443/TCP; 443/UDP es opcional. Compose no publica Java ni PostgreSQL.

Copia el proyecto a una carpeta privada del servidor y ejecuta desde su raíz:

```sh
npm run setup:production -- --domain app.tudominio.pe --admin administrador@tudominio.pe --support soporte@tudominio.pe
```

Crea `.env` una sola vez con cuatro secretos distintos para base, administración de base, Redis y cuenta inicial. No sobrescribe un archivo existente. Edita privadamente:

| Variable | Configuración |
| --- | --- |
| `DOMAIN` | Dominio sin protocolo ni ruta |
| `TLS_EMAIL` | Responsable del certificado |
| `SUPPORT_EMAIL` | Soporte público atendido por el equipo |
| `MAIL_FROM` | Remitente autorizado por SMTP |
| `SMTP_HOST`, `SMTP_PORT` | Servidor SMTP STARTTLS; por defecto 587 |
| `SMTP_USERNAME`, `SMTP_PASSWORD` | Credenciales de envío |
| `REDIS_PASSWORD` | Clave generada para el servicio Redis privado |
| `DATABASE_POOL_SIZE` | Quince conexiones por instancia por defecto |
| `BOOTSTRAP_ADMIN_EMAIL` | Correo nuevo del primer administrador |
| `BOOTSTRAP_ADMIN_PASSWORD` | Se genera; consérvalo en un gestor de contraseñas |

Conserva las claves PostgreSQL generadas. Cambiar solo `.env` después de crear el volumen no cambia la contraseña dentro de PostgreSQL; la rotación requiere actualizar el rol y la configuración de forma coordinada.

```sh
npm run preflight
```

Comprueba campos, secretos, modos y sintaxis de Compose. No comprueba DNS, entrega de correo ni credenciales del proveedor. `BILLING_MODE=disabled` y `AI_MODE=guided` permiten publicar el reto gratuito y la práctica guiada.

## 2. Construir y publicar

```sh
docker compose --env-file .env -f compose.production.yaml build app
docker compose --env-file .env -f compose.production.yaml up -d
docker compose --env-file .env -f compose.production.yaml ps
docker compose --env-file .env -f compose.production.yaml logs --tail 100 app proxy
npm run check:deployment -- https://app.tudominio.pe
```

Docker compila React y Java 17 y ejecuta sus pruebas. Caddy obtiene y renueva el certificado cuando DNS y puertos son accesibles. `pgdata` conserva base y adjuntos; otros volúmenes conservan certificados. Java corre sin privilegios, con sistema de archivos de solo lectura y `/tmp` temporal.

`check:deployment` exige HTTPS, recursos, HSTS y cookie `Secure`, `HttpOnly`, `SameSite=Lax`. `/api/health` y `/actuator/health/readiness` comprueban la base. Las métricas requieren administrador.

Inicia sesión con el administrador, cambia la contraseña en Ajustes y vuelve a entrar; se revocan las sesiones anteriores. Borra de `.env` los valores `BOOTSTRAP_ADMIN_EMAIL` y `BOOTSTRAP_ADMIN_PASSWORD` y recrea la app:

```sh
docker compose --env-file .env -f compose.production.yaml up -d --no-deps app app2
```

La cuenta permanece en PostgreSQL. **Equipo** permite asignar revisores y administradores. La app protege al último administrador contra eliminación o degradación.

## 3. Aceptación antes de abrir al público

1. Registra una cuenta de prueba, recibe correo real, verifica y recupera la contraseña. El buzón local no existe en `prod`.
2. Comprueba avance en dos dispositivos, recarga sin conexión y sincronización al reconectar.
3. Exporta un PNG, envíalo y publícale una devolución desde otra cuenta autorizada.
4. Instala la PWA en Android/iPhone físico y prueba su micrófono.
5. Crea una copia y ejecuta la comprobación de restauración.
6. Si activas pagos o IA, completa la aceptación con el proveedor.

Las pruebas entregadas usan entornos locales y contenedores. Esta aceptación final depende de tu dominio, cuentas y proveedores.

## 4. Copias y recuperación

```sh
npm run backup
npm run backup:verify -- backups/NOMBRE_DE_LA_COPIA.dump
```

La copia binaria de `pg_dump` incluye cuentas, progreso, sesiones, pedidos, auditoría y adjuntos. La verificación restaura en una base nueva con nombre aleatorio, consulta tablas y elimina solo esa base temporal. No cambia la base activa. Para otra configuración define `CHAKA_ENV_FILE` y, si corresponde, `COMPOSE_PROJECT_NAME`; ambos se heredan en los scripts.

Configura en el servidor una ejecución diaria de `npm run backup`, retención de varias generaciones y copia cifrada fuera del servidor. El paquete no contrata almacenamiento ni programa tareas en tu equipo. Las copias contienen datos privados. Conserva `.env` por separado y registra qué versión de imagen corresponde a cada copia.

Para recuperar la base activa, detén la app, verifica primero la copia y respalda el estado actual si es accesible. El siguiente comando **reemplaza las tablas de chaka**; corresponde al responsable de una recuperación. La redirección indicada es para terminal Linux:

```sh
docker compose --env-file .env -f compose.production.yaml stop app app2
docker compose --env-file .env -f compose.production.yaml exec -T db pg_restore -U chaka_admin --role=chaka_app --no-owner --clean --if-exists --exit-on-error -d chaka < backups/COPIA_VALIDADA.dump
docker compose --env-file .env -f compose.production.yaml start app app2
npm run check:deployment -- https://app.tudominio.pe
```

No uses `docker compose down -v` en producción: elimina los volúmenes de datos y certificados.

## 5. Mercado Pago, opcional

Usa una cuenta comercial propia y define quién atiende compras, soporte y devoluciones. Los pases no se renuevan automáticamente. Chaka no emite comprobantes fiscales ni tiene un panel que solicite devoluciones al proveedor.

Configura `BILLING_MODE=mercadopago`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` y `MP_LIVE=true`. Registra notificaciones de pagos (`payment`) en:

```text
https://app.tudominio.pe/api/billing/webhook
```

Usa la clave de firma del proveedor. Java valida `x-signature` y `x-request-id`, consulta el pago y contrasta pedido, importe, PEN y modo real. Un webhook repetido no añade otro pase. Devoluciones y contracargos confirmados revocan el acceso correspondiente.

Prueba antes Checkout Pro con cuentas de prueba en un entorno separado, otro dominio y otra base. Ese entorno usa perfil `local`, `MAIL_MODE=smtp`, `MP_LIVE=false`, `PUBLIC_ORIGIN=https://...` y `SERVER_SERVLET_SESSION_COOKIE_SECURE=true`; no lo abras como servicio comercial. En `prod` se exige `MP_LIVE=true`.

El responsable debe comprobar checkout, notificación, acceso al laboratorio y devolución antes de abrir los cobros. Las pruebas incluidas usan un proveedor simulado; no se cobró dinero real. Comprar exige completar el reto y verificar el correo. Sin configuración, el botón muestra “Pases aún no disponibles”.

## 6. OpenAI, opcional

Configura `AI_MODE=openai`, `AI_API_KEY` y `AI_MODEL` con un modelo compatible con Responses y Structured Outputs. La clave solo se usa en Java. Consulta [modelos y costos oficiales](https://developers.openai.com/api/docs/models) y establece presupuesto en el proveedor.

Se exige consentimiento y correo verificado; máximo seis respuestas por día y cuenta, moderación y salida limitada. Usa `store:false`; no envía audio, alias ni correo como parte de la práctica. Ante un fallo muestra una guía identificada.

Comprueba una frase con consentimiento y el respaldo con el proveedor inaccesible. Las pruebas entregadas usan un adaptador simulado; no acreditan llamadas facturadas. `AI_MODE=guided` mantiene la práctica guiada disponible.

Tras cambiar modo o credenciales:

```sh
npm run preflight
docker compose --env-file .env -f compose.production.yaml up -d --no-deps app app2
```

## 7. Operación y actualizaciones

Revisa **Equipo**, operaciones, correos fallidos, entregas y logs. El correo se reintenta hasta seis veces con espera creciente. Configura un monitor externo y sus alertas en tu hosting; el paquete no contrata vigilancia externa.

Antes de actualizar, crea y verifica una copia, conserva el código y etiqueta la imagen anterior. Construye y prueba la nueva imagen y recrea la app. Flyway aplica migraciones; no edites migraciones ya ejecutadas. Si cambia el esquema, una vuelta atrás puede requerir recuperar también una base compatible con la imagen anterior.

Los límites se comparten mediante Redis y las sesiones mediante PostgreSQL. Lee CAPACIDAD_10000.md y RESULTADOS_CARGA.md para el alcance medido. Los datos y servicios externos necesitan una aceptación en el servidor final. Los dos procesos Java no eliminan el punto único de fallo de una base, Redis o servidor físico.

## Actualizar desde la versión 2

Conserva y verifica una copia de PostgreSQL. Añade un secreto REDIS_PASSWORD nuevo a tu archivo privado sin cambiar las claves de la base existente. Reconstruye la imagen y arranca el Compose actualizado; Flyway añade los índices de la migración V3 y conserva cuentas y archivos. Redis mantiene solo límites temporales, por lo que las copias de datos canónicos siguen siendo las de PostgreSQL. Para rotar su clave, coordina Redis y ambas instancias Java. No restaures solo una imagen antigua contra un esquema incompatible.
