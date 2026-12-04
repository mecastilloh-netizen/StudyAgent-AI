import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {harness,evidence} from './harness.js';
import {extractDate} from '../agent/calendar-language.js';
import {offset,today} from '../backend/store.js';
// Proveedor HTTP de contrato: respuestas controladas para probar permisos y errores.
let mode='reminder',calls=0;
const simulated=createServer(async(req,res)=>{
 let raw='';for await(const chunk of req)raw+=chunk;const body=JSON.parse(raw);calls++;
 if(mode==='retry'&&calls===1){res.writeHead(503).end();return;}
 if(mode==='conversar'||mode==='afirmacion'){
   assert.equal(body.tool_choice,'auto');
   const content=mode==='conversar'?'<think>PRIVADO</think>Podemos practicar el tema el '+offset(today(),2)+' (mañana).':'Ya registré tu tarea en la agenda.';
   res.setHeader('content-type','application/json');
   res.end(JSON.stringify({choices:[{message:{role:'assistant',content,reasoning_content:'PRIVADO'}}]}));
   return;
 }
 const options={weekday:['proponer_evento',{title:'Robótica',category:'Clase',date:offset(extractDate('próximo sábado'),1),start:'22:00',end:'23:00'}],reminder:['proponer_recordatorio',{title:'Revisar material',date:offset(today(),2)}],forbidden:['crear_actividad',{id:1}],invalid:['calcular_prioridad',{due:'2026-02-31',minutes:30}],repeat:['listar_actividades',{}],status:['consultar_estado_aprobacion',{id:1}],retry:['consultar_materias',{}]};
 const [name,args]=options[mode];res.setHeader('content-type','application/json');
 const next=body.messages.at(-1)?.role==='tool'&&mode!=='repeat'?null:{id:'fixture-'+calls,type:'function',function:{name,arguments:JSON.stringify(args)}};
 res.end(JSON.stringify({choices:[{message:next?{role:'assistant',tool_calls:[next]}:{role:'assistant',content:'Fin de consulta.'}}]}));
});
await new Promise(ok=>simulated.listen(0,'127.0.0.1',ok));process.env.COMPATIBLE_URL='http://127.0.0.1:'+simulated.address().port+'/v1';
const h=await harness(),checks=[];
try{
 const p=(await h.state()).preferences[0];delete p.id;p.provider='compatible';await h.api('preferences','PUT',p);
 const r=await h.ask('Crea un recordatorio de ejemplo');assert.equal(r.state,'Esperando aprobación');const a=(await h.state()).approvals.at(-1);
 await h.api('approvals/'+a.id,'POST',{decision:'aprobar'});assert.ok((await h.state()).notifications.some(x=>x.title==='Revisar material'&&x.date));
 mode='status';assert.equal((await h.ask('Consultar decisión')).summary,'Aprobada');checks.push('Recordatorio supervisado y consulta de aprobación');
 const beforeChat=await h.state();
 mode='conversar';
 assert.equal((await h.ask('¿Cómo puedo estudiar mejor?')).summary,'Podemos practicar el tema el '+offset(today(),2)+'.');
 mode='afirmacion';
 assert.match((await h.ask('¿Qué cambió?')).summary,/agenda sigue igual/);
 const afterChat=await h.state();
 assert.deepEqual(afterChat.approvals,beforeChat.approvals);
 assert.deepEqual(afterChat.activities,beforeChat.activities);
 assert.ok(!JSON.stringify(afterChat).includes('PRIVADO'));
 checks.push('Conversación libre, privacidad de la deliberación y respuesta sin escritura');
 for(const m of ['forbidden','invalid','repeat']){mode=m;const before=(await h.state()).activities;assert.equal((await h.ask('Prueba de contrato '+m)).state,'Error');assert.deepEqual((await h.state()).activities,before);}
 checks.push('Bloqueo de escritor solicitado por el proveedor; esquema inválido; límite del bucle');
 mode='retry';calls=0;assert.equal((await h.ask('Consulta las materias')).state,'Completado');assert.ok(calls>=3);checks.push('Reintento HTTP 503 del proveedor de contrato');
 mode='weekday';const proposed=await h.ask('Necesito un hueco el próximo sábado por la noche para Robótica.');
 assert.equal(proposed.state,'Esperando aprobación');assert.equal((await h.state()).approvals.at(-1).value.date,extractDate('próximo sábado'));
 checks.push('El backend corrige un domingo sugerido por el modelo cuando se pide sábado');
 await h.api('reset','POST',{});const input='Planifica 60 minutos de estudio para Matemáticas el '+offset(today(),1)+' a las 15:00.';
 await h.ask(input);await h.ask(input);const [first,second]=(await h.state()).approvals;
 await h.api('approvals/'+first.id,'POST',{decision:'aprobar'});const snapshot=(await h.state()).sessions;await assert.rejects(h.api('approvals/'+second.id,'POST',{decision:'aprobar'}),/Conflicto/);
 assert.deepEqual((await h.state()).sessions,snapshot);assert.equal((await h.state()).approvals.at(-1).state,'Pendiente');checks.push('Revalidación de propuesta obsoleta; transacción sin escritura parcial');
 evidence('controles',{proveedor:'Doble HTTP local. Prueba de protocolo, sin inferencia.',comprobaciones:checks});console.log(checks);
}finally{await h.close();await new Promise(ok=>simulated.close(ok));}

