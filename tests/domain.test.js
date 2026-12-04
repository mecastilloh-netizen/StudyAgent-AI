import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {store,today,offset,activitySchema,saveActivity,resetDemo} from '../backend/store.js';
import {priority,conflicts,available,plan} from '../agent/planner.js';
import {calendarRequest,extractDate,resolveEventDate} from '../agent/calendar-language.js';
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

test('El viernes actual, las horas de 12 y 24 horas y el título indicado',()=>{
 const input='Quiero que en mi calendario, agregues este viernes Calculo I desde las 8pm a 9pm';
 assert.deepEqual(calendarRequest(input),['proponer_evento',{
   title:'Calculo I',category:'Clase',date:extractDate('este viernes'),start:'20:00',end:'21:00'
 }]);
 assert.equal(extractDate('este viernes','2026-12-04'),'2026-12-04');
 assert.equal(extractDate('el próximo viernes','2026-12-04'),'2026-12-11');
 assert.equal(extractDate('este viernes','2026-12-03'),'2026-12-04');
 assert.equal(calendarRequest('Agrega una clase al calendario')[1].title,undefined);
 assert.equal(calendarRequest('Qué clases tengo hoy en mi agenda')[0],'consultar_clases');
 assert.equal(calendarRequest('Agrega al calendario una clase de Física mañana de 8 a 9 de la noche')[1].start,'20:00');
});

test('Una clase puntual se aclara, se aprueba y convive con las clases semanales',async()=>{
 const s=fixture(),day=offset(today(),2);
 try{
   const weekday=new Date(day+'T12:00Z').getUTCDay();
   s.add('subjects',{name:'Física II',classes:[{weekday,start:'09:00',end:'10:00'}]});
   const before=s.all('events').length;
   // La misma conversación se resuelve en un espacio configurado con el proveedor local.
   const ask=text=>runAgent(s,text,{provider:'ollama'});
   assert.match((await ask('Agrega una clase al calendario')).summary,/Cómo se llama/);
   assert.match((await ask('Cálculo I')).summary,/Qué día/);
   assert.match((await ask(day+' a las 8pm')).summary,/hora termina/);
   const ready=await ask('9pm');
   assert.equal(ready.state,'Esperando aprobación');
   assert.equal(s.all('events').length,before);
   decide(s,s.all('approvals').at(-1).id,'aprobar');
   const event=s.all('events').at(-1);
   assert.equal(event.title,'Cálculo I');assert.equal(event.minutes,60);assert.equal(event.start,'20:00');
   s.add('events',{title:'Cine',date:day,start:'16:00',minutes:30});
   const listed=await ask('¿Qué clases tengo el '+day+'?');
   assert.match(listed.summary,/09:00–10:00 · Física II[\s\S]*20:00–21:00 · Cálculo I/);
   assert.doesNotMatch(listed.summary,/Cine/);
   assert.doesNotMatch((await ask('Qué clases tengo el '+offset(day,7))).summary,/Cálculo I/);
   const overlap=await ask('Agrega una clase de Inglés el '+day+' de 20:30 a 21:30');
   assert.match(overlap.summary,/no está disponible.*Cálculo I/);
   assert.equal((await ask('de 21:00 a 22:00')).state,'Esperando aprobación');
   const second=s.all('approvals').at(-1);
   s.add('events',{title:'Visita',date:day,start:'21:30',minutes:20});
   assert.throws(()=>decide(s,second.id,'aprobar'),/Visita/);
   decide(s,second.id,'rechazar');
   assert.equal(s.all('events').filter(x=>x.title==='Inglés').length,0);
 }finally{s.db.close();}
});

test('Próximo vencimiento separa prioridad, atrasos, empates y completadas',async()=>{
 const s=store(mkdtempSync(join(tmpdir(),'study-due-')),'personal');
 try{
   const ask=()=>runAgent(s,'Cual es la tarea que tengo que entregar lo mas antes antes de que acabe');
   assert.match((await ask()).summary,/No tienes entregas/);
   for(const [title,days,priority,done] of [['Lejana',5,'Alta',false],['Ensayo',0,'Baja',false],['Práctica',0,'Media',false],['Atrasada',-1,'Alta',false],['Completada',0,'Alta',true]]){
     saveActivity(s,{title,due:offset(today(),days),subject:null,priority,minutes:30,type:'Tarea',done,subtasks:[]});
   }
   const answer=await ask();assert.equal(answer.state,'Completado');
   assert.match(answer.summary,/Ensayo.*Práctica.*para hoy.*fuera de plazo.*Atrasada/);
   assert.doesNotMatch(answer.summary,/Completada|Lejana/);
   assert.match((await runAgent(s,'Que clases tengo hoy')).summary,/No tienes clases registradas/);
   assert.equal(s.all('approvals').length,0);
 }finally{s.db.close();}
});

test('La clase de Robótica conserva el sábado de Managua desde el mensaje hasta el calendario',async t=>{
 // Ya es sábado en UTC, pero todavía es viernes en Managua.
 t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-05T02:30:00Z')});
 const s=fixture();
 try{
   const input='Tengo una nueva clase este Sabado desde las 2PM hasta 3PM, ponle que es Robotica';
   const run=await runAgent(s,input,{provider:'ollama'});
   assert.equal(run.state,'Esperando aprobación');
   const [proposal]=s.all('approvals');
   assert.deepEqual(proposal.value,{title:'Robotica',category:'Clase',date:'2026-12-05',start:'14:00',end:'15:00'});
   assert.ok(!s.all('events').some(e=>e.title==='Robotica'));
   decide(s,proposal.id,'aprobar');
   assert.match((await runAgent(s,'¿Qué clases tengo el sábado?')).summary,/14:00–15:00 · Robotica/);
   assert.doesNotMatch((await runAgent(s,'¿Qué clases tengo el domingo?')).summary,/Robotica/);
 }finally{s.db.close();}
});

test('Una fecha propuesta por el modelo respeta el día escrito o solicita aclaración',()=>{
 assert.deepEqual(resolveEventDate('este sábado','2027-01-03','2026-12-31'),{date:'2027-01-02'});
 assert.deepEqual(resolveEventDate('sábado 19/12/2026','2026-12-06','2026-12-04'),{date:'2026-12-19'});
 assert.ok(resolveEventDate('sábado 2026-12-06','2026-12-06','2026-12-04').question);
 assert.ok(resolveEventDate('sábado o domingo','2026-12-06','2026-12-04').question);
});

test('Una indicación de nombre se separa del título en la propuesta y en el calendario',async t=>{
 t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-04T16:30:00Z')});
 const s=fixture();
 try{
   const input='QUiero que para mañana agregues una clase desde las 10am hasta las 11am, que se llame robotica';
   const run=await runAgent(s,input,{provider:'ollama'});
   assert.equal(run.summary,'Clase «robotica» el 2026-12-05, de 10:00 a 11:00. Revisa los cambios antes de aplicarlos.');
   const [proposal]=s.all('approvals');
   assert.deepEqual(proposal.value,{title:'robotica',category:'Clase',date:'2026-12-05',start:'10:00',end:'11:00'});
   decide(s,proposal.id,'aprobar');
   assert.equal(s.all('events').at(-1).title,'robotica');
   assert.equal(calendarRequest('Agrega una clase llamada «Robótica, nivel II» para mañana')[1].title,'Robótica, nivel II');
   assert.equal(calendarRequest('Agrega una clase que se llame para mañana')[1].title,undefined);
   assert.equal(calendarRequest('Que se llame: Robótica móvil',{category:'Clase',date:'2026-12-05'})[1].title,'Robótica móvil');
 }finally{s.db.close();}
});
