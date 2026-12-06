import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const input={};for(let i=2;i<process.argv.length;i+=2)input[process.argv[i].replace(/^--/,'')]=process.argv[i+1];
if(!/^(?=.{4,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$/i.test(input.domain||'')||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.admin||'')||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.support||''))throw new Error('Uso: npm run setup:production -- --domain app.tudominio.pe --admin tu@correo.pe --support soporte@correo.pe');
for(const value of Object.values(input))if(/[\r\n"'$`\\]/.test(value))throw new Error('Datos de configuración inválidos.');
const secret=()=>crypto.randomBytes(32).toString('hex');
const text=`# Archivo privado. No lo subas al repositorio ni lo envíes por chat.
DOMAIN=${input.domain.toLowerCase()}
TLS_EMAIL=${input.admin}
SUPPORT_EMAIL=${input.support}
DATABASE_PASSWORD=${secret()}
POSTGRES_ADMIN_PASSWORD=${secret()}
REDIS_PASSWORD=${secret()}
DATABASE_POOL_SIZE=15
BOOTSTRAP_ADMIN_EMAIL=${input.admin}
BOOTSTRAP_ADMIN_PASSWORD=${secret()}
MAIL_FROM=Chaka <${input.support}>
SMTP_HOST=
SMTP_PORT=587
SMTP_USERNAME=
SMTP_PASSWORD=
BILLING_MODE=disabled
MP_ACCESS_TOKEN=
MP_WEBHOOK_SECRET=
MP_LIVE=false
AI_MODE=guided
AI_API_KEY=
AI_MODEL=
`;
await fs.writeFile(path.join(root,'.env'),text,{flag:'wx',mode:0o600});
console.log('Se creó .env con secretos aleatorios. Completa SMTP_HOST, SMTP_USERNAME y SMTP_PASSWORD. Conserva la clave inicial del administrador en un gestor de contraseñas. Ejecuta npm run preflight antes de desplegar.');
