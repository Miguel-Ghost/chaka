import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
import {parseEnv} from 'node:util';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const envFile=path.resolve(root,process.argv[2]||'.env');
if(!fs.existsSync(envFile))throw new Error('Falta .env. Consulta docs/PRODUCCION.md.');
const parsed=parseEnv(fs.readFileSync(envFile,'utf8')),errors=[];
const required=['DOMAIN','TLS_EMAIL','SUPPORT_EMAIL','DATABASE_PASSWORD','POSTGRES_ADMIN_PASSWORD','REDIS_PASSWORD','MAIL_FROM','SMTP_HOST','SMTP_USERNAME','SMTP_PASSWORD'];
for(const name of required)if(!parsed[name]||/CAMBIAR|CHANGE_ME/.test(parsed[name]))errors.push('Configura '+name);
for(const name of ['DATABASE_PASSWORD','POSTGRES_ADMIN_PASSWORD','REDIS_PASSWORD'])if((parsed[name]||'').length<24)errors.push(name+' debe tener al menos 24 caracteres');
if(parsed.DATABASE_PASSWORD===parsed.POSTGRES_ADMIN_PASSWORD)errors.push('Usa contraseñas distintas para aplicación y administración de PostgreSQL');
if(parsed.BOOTSTRAP_ADMIN_EMAIL&&(parsed.BOOTSTRAP_ADMIN_PASSWORD||'').length<16)errors.push('Configura una contraseña inicial de administrador de al menos 16 caracteres');
if(!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(parsed.DOMAIN||''))errors.push('DOMAIN debe ser un nombre DNS, sin protocolo ni ruta');
if(parsed.BILLING_MODE==='mercadopago'){for(const name of ['MP_ACCESS_TOKEN','MP_WEBHOOK_SECRET'])if(!parsed[name])errors.push('Configura '+name);if(parsed.MP_LIVE!=='true')errors.push('Producción comercial requiere MP_LIVE=true; usa un entorno de pruebas separado para pagos de prueba')}
if(parsed.AI_MODE==='openai'&&(!parsed.AI_API_KEY||!parsed.AI_MODEL))errors.push('Configura AI_API_KEY y AI_MODEL');
if(!['disabled','mercadopago'].includes(parsed.BILLING_MODE||'disabled'))errors.push('BILLING_MODE no válido');
if(!['guided','openai'].includes(parsed.AI_MODE||'guided'))errors.push('AI_MODE no válido');
if(parsed.BILLING_MODE==='mercadopago'&&(parsed.MP_WEBHOOK_SECRET||'').length<24)errors.push('MP_WEBHOOK_SECRET debe tener al menos 24 caracteres');
const pool=Number(parsed.DATABASE_POOL_SIZE||15);if(!Number.isInteger(pool)||pool<5||pool>30)errors.push('DATABASE_POOL_SIZE debe ser un entero entre 5 y 30 por instancia');
if(errors.length){for(const line of errors)console.error('- '+line);process.exit(1)}
const result=spawnSync('docker',['compose','--env-file',envFile,'-f','compose.production.yaml','config','--quiet'],{cwd:root,stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);
console.log('Configuración local válida. Esto no confirma DNS, entrega de correo ni pagos reales: compruébalos en el servidor antes de abrir el servicio.');
