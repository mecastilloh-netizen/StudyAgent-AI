import {mkdirSync} from 'node:fs';import {join} from 'node:path';
import assert from 'node:assert/strict';
import {harness,evidence} from './harness.js';import {openBrowser} from './chromium.js';import {root} from '../backend/server.js';
const h=await harness(),browser=await openBrowser(),page=await browser.newPage({viewport:{width:1440,height:1000},locale:'es-NI'}),errors=[],checks=[];
page.on('pageerror',e=>errors.push(e.message));page.on('dialog',x=>x.accept());
const dir=process.env.STUDY_SCREENSHOTS||join(root,'docs/evidencias');mkdirSync(dir,{recursive:true});
const button=(n)=>page.getByRole('button',{name:n,exact:true});
const nav=async n=>{await page.locator('nav').getByRole('button',{name:new RegExp('^'+n)}).click();};
const shot=async n=>page.screenshot({path:join(dir,n+'.png'),animations:'disabled'});
try{
 await page.goto(h.url);await page.getByRole('heading',{name:'Resumen académico'}).waitFor();await shot('01-resumen');checks.push('Resumen y gráfico semanal');
 for(const section of ['Agente','Actividades','Agente','Demostración académica','Actividades']){
   await nav(section);
   const headings=await page.locator('main h1').allTextContents();
   assert.deepEqual(headings,[section==='Agente'?'Agente de estudio':section]);
 }
 checks.push('Un único encabezado al salir y volver al agente');
 await button('Notificaciones').click();await page.getByRole('heading',{name:'Notificaciones'}).waitFor();await button('Notificaciones').click();
 await nav('Materias');await button('Nueva materia').click();await page.getByLabel('Nombre',{exact:true}).fill('Sistemas de prueba');await page.getByLabel('Docente',{exact:true}).fill('Docente ficticio');await button('Añadir clase').click();await button('Guardar materia').click();await page.getByRole('heading',{name:'Sistemas de prueba'}).waitFor();
 await nav('Actividades');await button('Nueva actividad').click();await page.getByLabel('Título',{exact:true}).fill('Entrega E2E');await page.getByLabel('Materia',{exact:true}).selectOption({label:'Sistemas de prueba'});await button('Añadir subtarea').click();await page.getByLabel('Título de subtarea').fill('Verificar formulario');await button('Guardar actividad').click();await page.getByLabel('Buscar actividad o materia').fill('Entrega E2E');await page.locator('.row').click();await page.getByLabel('Completada',{exact:true}).check();await button('Guardar actividad').click();await page.getByLabel('Filtrar actividades').selectOption('Completadas');await button('Ver tablero').click();await page.locator('.kanban button').click();await button('Eliminar').click();await page.waitForFunction(()=>!document.querySelector('dialog'));checks.push('Materia con clase; actividad con subtarea; completar, buscar, filtrar, tablero y eliminar');
 await nav('Calendario');await button('Semana').click();await button('Día').click();await button('Siguiente').click();await button('Reprogramar').click();await page.getByLabel('Inicio',{exact:true}).fill('13:00');await button('Guardar horario').click();await page.waitForFunction(()=>!document.querySelector('dialog'));await button('Mes').click();await shot('02-calendario');checks.push('Mes, semana, día y reprogramación');
 await nav('Demostración académica');await button('Reiniciar demo').click();await button('Ejecutar escenario').click();await button('Aprobar').waitFor();await shot('03-propuesta');await button('Modificar').click();await page.getByLabel('Minutos',{exact:true}).fill('105');await button('Aprobar cambios').click();await page.getByText('Cambios guardados en SQLite.',{exact:true}).first().waitFor();await button('Registro').click();await shot('04-aprobada');assert.equal((await h.state()).activities.at(-1).minutes,105);checks.push('Escenario normal, edición de propuesta y aprobación desde el navegador');
 await page.getByLabel('Selecciona un escenario').selectOption('1');await button('Ejecutar escenario').click();await page.getByText('Esperando información',{exact:true}).waitFor();await page.getByLabel('Mensaje',{exact:true}).fill((await h.state()).activities[0].due);await button('Enviar').click();await button('Rechazar').click();await nav('Historial');await page.locator('summary').first().click();await shot('05-historial');checks.push('Aclaración en conversación, rechazo e historial');
 await nav('Planificador');await button('Preparar propuesta').click();await button('Aprobar').waitFor();await nav('Aprobaciones');await button('Rechazar').first().click();checks.push('Planificador y centro de aprobaciones');
 await nav('Agente');
 const editor=page.getByLabel('Mensaje',{exact:true});
 const before=(await h.state()).messages.length;
 await button('¿Qué hago primero?').click();
 assert.equal(await editor.inputValue(),'¿Qué hago primero?');
 assert.equal(await editor.evaluate(el=>document.activeElement===el),true);
 await editor.press('End');await editor.press('Shift+Enter');
 assert.match(await editor.inputValue(),/\n$/);
 assert.equal((await h.state()).messages.length,before);
 await editor.press('Enter');await page.getByText('Completado',{exact:true}).first().waitFor();
 assert.equal(await editor.inputValue(),'');checks.push('Sugerencias editables, salto de línea y envío con Enter');await shot('09-agente');

 await editor.fill('Agrega al calendario mañana una clase de Cálculo I de 8pm a 9pm');
 await editor.press('Enter');await button('Modificar').click();
 await page.getByLabel('Fin',{exact:true}).fill('21:15');await button('Aprobar cambios').click();
 await page.waitForFunction(()=>!document.querySelector('dialog'));
 await nav('Calendario');await button('Día').click();await button('Siguiente').click();
 const clase=page.locator('.line').filter({hasText:'Cálculo I'});
 await clase.getByText('20:00–21:15 · Clase',{exact:true}).waitFor();
 await nav('Agente');await editor.fill('¿Qué clases tengo mañana?');await editor.press('Enter');
 await page.locator('.bubble.assistant').filter({hasText:'20:00–21:15 · Cálculo I'}).waitFor();
 checks.push('Clases puntuales desde el chat, edición antes de aprobar y consulta del horario');

 await nav('Configuración');await page.getByLabel('Tema',{exact:true}).selectOption('oscuro');await button('Guardar preferencias').click();await page.waitForFunction(()=>document.documentElement.dataset.theme==='oscuro');const download=page.waitForEvent('download');await button('Exportar JSON').click();assert.match((await download).suggestedFilename(),/json$/);await nav('Resumen');await shot('06-oscuro');checks.push('Tema oscuro y exportación');
 await page.getByLabel('Espacio de trabajo',{exact:true}).selectOption('personal');await page.getByText('Espacio personal',{exact:true}).waitFor();assert.equal(await page.locator('.row').count(),0);
 await page.getByLabel('Espacio de trabajo',{exact:true}).selectOption('demo');await nav('Configuración');await page.getByLabel('Tema',{exact:true}).selectOption('claro');await button('Guardar preferencias').click();
 await nav('Resumen');for(const width of [768,390]){await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await button('Abrir menú').click();await nav('Calendario');await button('Abrir menú').click();await nav('Resumen');await shot(width===390?'07-movil':'08-tableta');
  await button('Abrir menú').click();await nav('Agente');
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await button('Quiero registrar una entrega').click();assert.equal(await editor.inputValue(),'Quiero registrar una entrega');
  if(width===390)await shot('10-chat-movil');
  await button('Abrir menú').click();await nav('Resumen');}checks.push('Aislamiento de perfiles y navegación a 768 y 390 px');
 assert.deepEqual(errors,[]);evidence('navegador',{motor:'Chromium / Playwright',resoluciones:[1440,768,390],comprobaciones:checks,errores:errors});console.log(checks);
}finally{await browser.close();await h.close();}

