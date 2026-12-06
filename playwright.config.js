import {defineConfig} from '@playwright/test';
const base=process.env.CHAKA_E2E_BASE_URL||'http://127.0.0.1:8085';
export default defineConfig({
 testDir:'./tests/e2e',timeout:120000,expect:{timeout:15000},fullyParallel:false,workers:1,
 reporter:[['list'],['html',{open:'never',outputFolder:'test-results/report'}]],
 outputDir:'test-results/artifacts',
 use:{baseURL:base,headless:true,acceptDownloads:true,screenshot:'only-on-failure',trace:'retain-on-failure',launchOptions:{...(process.env.CHAKA_BROWSER_EXECUTABLE?{executablePath:process.env.CHAKA_BROWSER_EXECUTABLE}:{}),args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']}},
 projects:[{name:'desktop',use:{viewport:{width:1440,height:1000}}},{name:'mobile',use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}],
 webServer:{command:'npm start',url:base+'/api/health',reuseExistingServer:!!process.env.CHAKA_E2E_BASE_URL,timeout:90000,env:{...process.env,PORT:new URL(base).port||'8085',PUBLIC_ORIGIN:base,SPRING_PROFILES_ACTIVE:'local',DATABASE_URL:process.env.CHAKA_E2E_DATABASE_URL||'jdbc:h2:mem:chaka_e2e;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1',DATABASE_USER:process.env.CHAKA_E2E_DATABASE_USER||'sa',DATABASE_PASSWORD:process.env.CHAKA_E2E_DATABASE_PASSWORD||'',BOOTSTRAP_ADMIN_EMAIL:'qa-admin@chaka.test',BOOTSTRAP_ADMIN_PASSWORD:'Quality-check-only-2026!',MAIL_MODE:'local',BILLING_MODE:'disabled',AI_MODE:'guided'}}
});
