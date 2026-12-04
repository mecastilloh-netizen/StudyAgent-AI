import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {store,today,offset,activitySchema,saveActivity,resetDemo} from '../backend/store.js';
import {priority,conflicts,available,plan} from '../agent/planner.js';
import {extractDate} from '../agent/providers.js';
import {runAgent,decide} from '../agent/engine.js';
function fixture(){return store(mkdtempSync(join(tmpdir(),'study-unit-')),'demo');}
test('La simulación explica sus capacidades y justifica la prioridad con la agenda',async()=>{
 const s=fixture();
 try{
   await runAgent(s,'Quiero registrar una entrega');
   const help=await runAgent(s,'Como me puedes ayudar\\\n');
   assert.equal(help.state,'Completado');
   assert.match(help.summary,/Prototipo de interfaz/);
   assert.match(help.summary,/minutos/);
   const followUp=await runAgent(s,'¿Y por qué empezar por esa?');
   assert.match(followUp.summary,/Examen de álgebra/);
   assert.equal(s.all('approvals').length,0);
 }finally{s.db.close();}
});
test('Una entrega genérica pide los campos que faltan y conserva las respuestas',async()=>{
 const s=fixture();
 try{
   const initial=s.all('activities').length;
   for(let i=0;i<3;i++){
     const run=await runAgent(s,'Quiero registrar una entrega');
     assert.equal(run.summary,'¿Cómo se llama la entrega y para cuándo es?');
     assert.equal(run.state,'Esperando información');
   }
   assert.equal((await runAgent(s,'Es para mañana')).summary,'¿Cómo se llama la entrega?');
   const run=await runAgent(s,'Estudio de campo');
   assert.equal(run.state,'Esperando aprobación');
   const [proposal]=s.all('approvals');
   assert.equal(proposal.value.title,'Estudio de campo');
   assert.equal(proposal.value.due,offset(today(),1));
   assert.equal(s.all('activities').length,initial);
   decide(s,proposal.id,'aprobar');
   assert.equal(s.all('activities').at(-1).title,'Estudio de campo');
 }finally{s.db.close();}
});
test('Una entrega acepta título libre primero o todos los datos en un mensaje',async()=>{
 const s=fixture();
 try{
   await runAgent(s,'Quisiera anotar una entrega');
   const waiting=await runAgent(s,'Informe de laboratorio');
   assert.match(waiting.summary,/fecha de entrega/i);
   await runAgent(s,'El viernes');
   assert.equal(s.all('approvals')[0].value.title,'Informe de laboratorio');
   const one=await runAgent(s,'Quiero registrar una entrega: Ensayo comparativo para mañana, de Programación, 90 minutos');
   assert.equal(one.state,'Esperando aprobación');
   const value=s.all('approvals').at(-1).value;
   assert.equal(value.title,'Ensayo comparativo');
   assert.equal(value.subject,1);
   assert.equal(value.minutes,90);
 }finally{s.db.close();}
});
test('Prioridad por vencimiento y esfuerzo',()=>{assert.equal(priority(offset(today(),2),30),'Alta');assert.equal(priority(offset(today(),5),180),'Alta');assert.equal(priority(offset(today(),9),30),'Baja');});
test('Fechas relativas y validación de fecha imposible',()=>{assert.equal(extractDate('mañana'),offset(today(),1));assert.equal(activitySchema.shape.due.safeParse('2026-02-30').success,false);});
test('Se consideran evento, límite diario y disponibilidad',()=>{const s=fixture(),d=offset(today(),1);try{assert.ok(conflicts(s,{date:d,start:'15:30',minutes:30}).includes('Taller de laboratorio'));assert.ok(conflicts(s,{date:d,start:'07:00',minutes:30}).length);assert.ok(!available(s,{from:d,until:d,minutes:181}).length);}finally{s.db.close();}});
test('Plan sin solapamientos ni exceso de plazo',()=>{const s=fixture();try{const {slots}=plan(s);assert.ok(slots.length);const seen=[];for(const x of slots){assert.deepEqual(conflicts(s,x,[],seen),[]);assert.ok(x.date<=s.get('activities',x.activity).due);seen.push(x);}}finally{s.db.close();}});
test('Restauración aislada y duplicado normalizado',()=>{const s=fixture();try{const {id,key,...a}=s.get('activities',1);assert.throws(()=>saveActivity(s,{...a,title:' '+a.title.toUpperCase()+' '}),/existe/);const personal=store(mkdtempSync(join(tmpdir(),'study-unit-')),'personal');try{assert.throws(()=>resetDemo(personal),/demostración/);}finally{personal.db.close();}}finally{s.db.close();}});
