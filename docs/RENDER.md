# Demostración gratuita en Render

[Crear demo en Render](https://render.com/deploy?repo=https://github.com/Miguel-Ghost/chaka)

El repositorio incluye `render.yaml`: un solo servicio web Docker, plan **Free**, perfil Spring `demo`, puerto 10000 y comprobación `/actuator/health/readiness`. La web React, API Java y PWA comparten origen HTTPS. No necesita PostgreSQL, Redis, SMTP ni claves externas para la demostración.

También puedes crear un Web Service desde la URL pública del repositorio, seleccionar Docker y Free, añadir `SPRING_PROFILES_ACTIVE=demo` y `PORT=10000`, y usar la ruta de salud indicada. Render proporciona `RENDER_EXTERNAL_URL`, que la aplicación utiliza como origen público.

## Qué puedes probar

Entra con un alias opcional, completa tus preferencias y abre **Mi ruta**. Escribe qué quieres aprender, tu objetivo, nivel y horario. Chaka organiza sesiones con actividades, recursos y comprobaciones. Puedes guardar hasta cinco rutas, marcar sesiones, escribir notas, descargar el plan y seguir sin conexión; los cambios se sincronizan al recuperar acceso.

Hay temarios de POO, SQL, algoritmos, React, Java, Python, desarrollo web, Excel, inglés, diseño, álgebra y React + Java. POO también reconoce su nombre completo y tiene doce unidades, desde clases y objetos hasta un proyecto de biblioteca. Para otros temas se solicitan de dos a seis subtemas escritos por el usuario; no se presenta un temario genérico como especializado. Las sesiones de práctica se diferencian de las de explicación y de los casos nuevos. La demo no utiliza IA generativa ni requiere una clave externa. Las rutas no certifican dominio: el avance refleja sesiones que el usuario marca como realizadas. El enlace antiguo `/#/practicar` abre la nueva sección.

También puedes recorrer el reto de diseño, crear y descargar una pieza del taller, enviar un PNG/JPG/PDF de ejemplo de hasta 1 MB y abrir una devolución **simulada**, identificada como tal. En Ajustes puedes exportar el avance y salir. La PWA permite instalar la web desde un navegador compatible.

Los invitados son estudiantes y solo pueden consultar sus propios archivos. Se mantienen sesiones HttpOnly con cookie Secure, CSRF, límites de solicitudes y aislamiento entre cuentas. No se habilitan un buzón público, usuarios administradores, cobros ni envío de correos. El registro con correo y la recuperación de contraseña se rechazan en este perfil. Hay un máximo de 100 espacios temporales por ciclo del servicio para acotar el uso de recursos.

## Límites de esta modalidad

Render Free puede suspender la web por inactividad; la primera visita puede tardar. La base H2 y los archivos se guardan en disco efímero: pueden desaparecer con reinicios o despliegues. No uses datos personales ni documentos reales. Una sesión cerrada no tiene contraseña para recuperarla. Descarga una copia del avance antes de salir.

Este servicio gratuito sirve para demostrar el producto. No acredita capacidad para 10 000 usuarios concurrentes. Para servicio permanente usa el perfil `prod`, PostgreSQL persistente, Redis, correo y los recursos descritos en `PRODUCCION.md` y `CAPACIDAD_10000.md`. Las validaciones de producción siguen vigentes y el inicio falla si se mezclan `prod` y `demo`.

Referencias: [servicios gratuitos](https://render.com/docs/free), [Blueprint](https://render.com/docs/blueprint-spec), [variables de entorno](https://render.com/docs/environment-variables).
