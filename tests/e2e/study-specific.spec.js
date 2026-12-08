import {test, expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';

test('POO y SQL muestran temas distintos; el tema desconocido solicita subtemas',async({page,context},testInfo)=>{
 const csrf=await (await context.request.get('/api/auth/csrf')).json();
 const response=await context.request.post('/api/auth/register',{headers:{'X-CSRF-TOKEN':csrf.token},data:{name:'Prueba rutas',email:`study-${randomUUID()}@chaka.test`,password:randomUUID()+'!',terms:true}});
 expect(response.ok()).toBe(true);
 await page.goto('/#/aprender');
 await page.getByLabel('¿Qué quieres aprender?',{exact:true}).fill('POO en Java');
 await expect(page.getByText('Clases y objetos',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Crear mi ruta de estudio',exact:true}).click();
 await expect(page.getByRole('heading',{name:/Clases y objetos/})).toBeVisible();
 await expect(page.getByText(/Dibuja la clase Libro/)).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('poo.png'),fullPage:true});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.getByRole('button',{name:'Crear otra ruta',exact:true}).click();
 await page.getByLabel('¿Qué quieres aprender?',{exact:true}).fill('SQL');
 await expect(page.getByText('Tablas, filas y claves',{exact:true})).toBeVisible();
 await page.getByLabel('¿Qué quieres aprender?',{exact:true}).fill('Historia de mi distrito');
 await page.getByRole('button',{name:'Crear mi ruta de estudio',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('Añade entre dos y seis subtemas');
 await page.getByLabel('Entre dos y seis subtemas, separados por comas',{exact:true}).fill('Orígenes del distrito, Cambios de la población');
 await page.getByRole('button',{name:'Crear mi ruta de estudio',exact:true}).click();
 await expect(page.getByRole('heading',{name:/Orígenes del distrito/})).toBeVisible();
});
