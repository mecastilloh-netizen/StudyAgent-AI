import assert from 'node:assert/strict';
import {harness,evidence} from './harness.js';
import {today,offset} from '../backend/store.js';
const h=await harness(),rows=[];const due=offset(today(),5),tomorrow=offset(today(),1);
const cases=[
 ['Registro normal','Tengo un proyecto «Motor de búsqueda» de Programación para el '+due+' de 120 minutos.','Propuesta antes del alta; una actividad después.'],
 ['Información incompleta','Tengo que entregar un proyecto de programación','Pedir la fecha y retomar el encargo.'],
 ['Conflicto de horario','Planifica 60 minutos de estudio para Matemáticas el '+tomorrow+' a las 15:00.','Detectar el taller y ofrecer un intervalo libre.'],
 ['Actividad duplicada','Tengo un proyecto «Prototipo de interfaz» de Diseño digital para el '+offset(today(),2)+' de 150 minutos.','Proponer actualizar el mismo registro.'],
 ['Rechazo humano','Reorganiza mi horario porque mañana no podré estudiar.','Conservar todas las sesiones después del rechazo.'],
 ['Fallo de herramienta','Tengo un proyecto «Laboratorio de redes» de Programación para el '+due+' de 90 minutos.','Registrar el error y detener el alta.']];
try{
 for(const [i,[name,input,expected]] of cases.entries()){
 await h.api('reset','POST',{});const before=await h.state();const start=performance.now();
 let run=await h.ask(input,{fault:i===5});const original=run.id;let seen=await h.state();assert.deepEqual(seen.activities,before.activities);assert.deepEqual(seen.sessions,before.sessions);
 let a=seen.approvals.at(-1),observed;
 if(i===1){assert.equal(run.state,'Esperando información');assert.equal(a,undefined);run=await h.ask(due);a=(await h.state()).approvals.at(-1);assert.equal(a.value.due,due);assert.equal(a.value.subject,1);observed='Pidió la fecha, recuperó la materia y preparó una propuesta al recibirla.';}
 else if(i===5){assert.equal(run.state,'Error');assert.equal(a,undefined);assert.ok(seen.calls.some(x=>!x.ok));observed=run.summary;}
 else {
 assert.equal(run.state,'Esperando aprobación');assert.ok(a);
 if(i===0){assert.equal(a.value.title,'Motor de búsqueda');assert.equal(a.value.minutes,120);assert.equal(a.value.due,due);assert.equal(a.value.subject,1);}
 if(i===2){assert.equal(a.value.slots[0].date,tomorrow);assert.notEqual(a.value.slots[0].start,'15:00');assert.ok(a.reason.includes('Taller'));}
 if(i===3){assert.equal(a.kind,'Actualizar actividad');assert.equal(a.value.target,1);}
 if(i===4){assert.ok(a.value.slots.some(x=>x.replace===1));}
 const decision=i===4?'rechazar':'aprobar';await h.api('approvals/'+a.id,'POST',{decision});
 await assert.rejects(h.api('approvals/'+a.id,'POST',{decision}));
 seen=await h.state();
 if(i===0){assert.equal(seen.activities.length,before.activities.length+1);observed='Una actividad creada tras aprobar. La segunda aprobación fue bloqueada.';}
 if(i===2){assert.equal(seen.sessions.length,before.sessions.length+1);observed='Taller detectado a las 15:00. Sesión aprobada a las '+a.value.slots[0].start+'.';}
 if(i===3){assert.equal(seen.activities.length,before.activities.length);assert.equal(seen.activities[0].minutes,150);observed='Mismo identificador de actividad; duración actualizada a 150 min.';}
 if(i===4){assert.deepEqual(seen.sessions,before.sessions);assert.deepEqual(seen.activities,before.activities);observed='Solicitud cancelada; actividades y sesiones idénticas a la instantánea inicial.';}
 }
 const end=await h.state();rows.push({escenario:name,entrada:input,esperado:expected,obtenido:observed,estado:end.runs.at(-1).state,veredicto:'Verificado',ms:+(performance.now()-start).toFixed(2),herramientas:[...new Set(end.calls.filter(x=>x.run>=original).map(x=>x.name))],errores:i===5?'Indisponibilidad inducida del calendario.':'Ninguno en esta ejecución.',correccion:i===5?'Interrupción y registro del fallo.':'No requerida en esta ejecución.'});console.log(name,rows.at(-1).ms+' ms');
 }
 evidence('escenarios',rows);
 const unsecured=await fetch(h.url+'/api/demo/reset',{method:'POST'});assert.equal(unsecured.status,403);
 const other=await h.api('state','GET',undefined,'personal');assert.equal(other.activities.length,0);
 const p=(await h.state()).preferences[0];delete p.id;p.allowProposals=false;await h.api('preferences','PUT',p);
 assert.equal((await h.ask(cases[0][1])).state,'Error');
 const saved=await h.state();await h.close();const reopened=await harness(h.dir);try{assert.deepEqual((await reopened.state()).runs,saved.runs);assert.deepEqual((await reopened.state()).preferences,saved.preferences);}finally{await reopened.close();}
 evidence('integracion',{bloqueoSinSesion:true,aislamiento:true,permisoRevocado:true,persistenciaTrasReabrir:true});
}catch(e){console.error(e);await h.close().catch(()=>{});process.exitCode=1;}

