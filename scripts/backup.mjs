import fs from 'node:fs';import fsp from 'node:fs/promises';import path from 'node:path';import {spawn} from 'node:child_process';import {pipeline} from 'node:stream/promises';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),folder=path.join(root,'backups');await fsp.mkdir(folder,{recursive:true,mode:0o700});
const name='chaka-'+new Date().toISOString().replaceAll(':','-').replaceAll('.','-')+'.dump',target=path.join(folder,name);
const output=fs.createWriteStream(target,{flags:'wx',mode:0o600});
const child=spawn('docker',['compose','--env-file',process.env.CHAKA_ENV_FILE||'.env','-f','compose.production.yaml','exec','-T','db','pg_dump','-U','chaka_admin','-d','chaka','-Fc','--no-owner'],{cwd:root,stdio:['ignore','pipe','inherit']});
const ended=new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(new Error('pg_dump terminó con código '+code)))});
try{await Promise.all([pipeline(child.stdout,output),ended]);console.log('Copia creada: '+target)}catch(e){await fsp.rename(target,target+'.failed').catch(()=>{});throw e}
