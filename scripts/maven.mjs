import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
export function maven(goals){const args=['-B','-ntp',...(process.env.CHAKA_MAVEN_REPO?['-Dmaven.repo.local='+process.env.CHAKA_MAVEN_REPO]:[]),...goals];let command='mvn',full=args;
 if(process.platform==='win32'){
  const located=spawnSync('where.exe',['mvn.cmd'],{encoding:'utf8'});const script=located.stdout?.split(/\r?\n/).find(p=>p&&fs.existsSync(p));const home=process.env.MAVEN_HOME||process.env.M2_HOME||(script?path.dirname(path.dirname(script)):null);
  if(!home)throw new Error('No se encontró Maven. Instala Maven 3.6.3 o superior.');const boot=fs.readdirSync(path.join(home,'boot')).find(n=>/^plexus-classworlds-.*\.jar$/.test(n));if(!boot)throw new Error('La instalación de Maven está incompleta.');
  command='java';full=['-classpath',path.join(home,'boot',boot),'-Dmaven.home='+home,'-Dclassworlds.conf='+path.join(home,'bin/m2.conf'),'-Dmaven.multiModuleProjectDirectory='+path.join(root,'backend'),'org.codehaus.plexus.classworlds.launcher.Launcher',...args];
 }
 const result=spawnSync(command,full,{cwd:path.join(root,'backend'),stdio:'inherit',shell:false});if(result.error)throw result.error;if(result.status!==0)process.exit(result.status||1);
}
